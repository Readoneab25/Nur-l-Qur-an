import numpy as np
import pytest

from hre.features import frame_rms, frame_signal, mel_filterbank, mfcc_features


def tone(frequency=220.0, seconds=0.4, sample_rate=16000):
    time = np.arange(int(seconds * sample_rate)) / sample_rate
    return (0.3 * np.sin(2 * np.pi * frequency * time)).astype(np.float32)


def test_frame_signal_returns_overlapping_frames():
    frames = frame_signal(tone(), 16000)
    assert frames.ndim == 2
    assert frames.shape[1] == 400
    assert frames.shape[0] > 1


def test_short_signal_is_zero_padded():
    frames = frame_signal(np.array([0.1, 0.2]), 16000)
    assert frames.shape == (1, 400)
    assert np.allclose(frames[0, :2], [0.1, 0.2])
    assert np.all(frames[0, 2:] == 0)


def test_mel_filterbank_has_expected_shape_and_nonnegative_values():
    filters = mel_filterbank(16000, n_fft=512, n_mels=26)
    assert filters.shape == (26, 257)
    assert np.all(filters >= 0)
    assert np.all(np.isfinite(filters))


def test_mfcc_features_are_finite_and_frame_major():
    features = mfcc_features(tone(), 16000)
    assert features.shape[1] == 13
    assert features.shape[0] > 1
    assert np.all(np.isfinite(features))


def test_rms_is_higher_for_louder_signal():
    quiet = frame_rms(tone() * 0.1, 16000)
    loud = frame_rms(tone() * 0.8, 16000)
    assert np.mean(loud) > np.mean(quiet)


def test_invalid_mfcc_configuration_fails():
    with pytest.raises(ValueError):
        mfcc_features(tone(), 16000, n_mfcc=40, n_mels=26)


def test_frame_signal_enforces_frame_budget_before_indexing():
    with pytest.raises(ValueError, match="limit is"):
        frame_signal(np.ones(16000), 16000, max_frames=10)


def test_frame_signal_rejects_invalid_frame_budget():
    with pytest.raises(ValueError, match="max_frames"):
        frame_signal(tone(), 16000, max_frames=0)


@pytest.mark.parametrize("frame_ms,hop_ms", [
    (float("nan"), 10.0), (25.0, float("inf")), (0.0, 10.0)
])
def test_frame_signal_rejects_nonfinite_or_nonpositive_durations(frame_ms, hop_ms):
    with pytest.raises(ValueError, match="durations"):
        frame_signal(tone(), 16000, frame_ms=frame_ms, hop_ms=hop_ms)


def test_frame_signal_requires_integer_sample_rate():
    with pytest.raises(ValueError, match="positive integer"):
        frame_signal(tone(), 16000.5)


def test_mel_filterbank_rejects_unresolvable_configuration():
    with pytest.raises(ValueError, match="resolution"):
        mel_filterbank(16000, n_fft=16, n_mels=26)


def test_mel_filterbank_rejects_nonfinite_bounds():
    with pytest.raises(ValueError, match="finite"):
        mel_filterbank(16000, low_hz=float("nan"))


def test_frame_signal_rejects_complex_audio():
    with pytest.raises(ValueError, match="Complex-valued"):
        frame_signal(np.array([1 + 2j, 2 + 3j]), 16000)

def test_frame_signal_rejects_boolean_budget_and_complex_durations():
    with pytest.raises(ValueError, match="max_frames"):
        frame_signal(tone(), 16000, max_frames=True)
    with pytest.raises(ValueError, match="durations"):
        frame_signal(tone(), 16000, frame_ms=25 + 1j)

def test_mel_filterbank_rejects_non_numeric_or_complex_bounds():
    with pytest.raises(ValueError, match="low_hz"):
        mel_filterbank(16000, low_hz="50")
    with pytest.raises(ValueError, match="high_hz"):
        mel_filterbank(16000, high_hz=7000 + 1j)
