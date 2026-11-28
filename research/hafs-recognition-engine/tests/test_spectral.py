import numpy as np
import pytest

from hre.spectral import extract_spectral_features


def make_tone(frequency, seconds=0.25, sample_rate=16000):
    time = np.arange(int(seconds * sample_rate)) / sample_rate
    return (0.4 * np.sin(2 * np.pi * frequency * time)).astype(np.float32)


def test_spectral_features_are_finite_and_frame_aligned():
    result = extract_spectral_features(make_tone(400), 16000)
    lengths = {
        len(result.centroid_hz),
        len(result.spread_hz),
        len(result.skewness),
        len(result.kurtosis),
        len(result.zero_crossing_rate),
        len(result.rms),
        len(result.positive_spectral_flux),
    }
    assert len(lengths) == 1
    assert np.all(np.isfinite(result.centroid_hz))
    assert np.all(np.isfinite(result.kurtosis))


def test_centroid_tracks_tone_frequency_approximately():
    low = extract_spectral_features(make_tone(300), 16000)
    high = extract_spectral_features(make_tone(2400), 16000)
    assert np.median(high.centroid_hz) > np.median(low.centroid_hz)


def test_spectral_features_reject_invalid_fft_size():
    with pytest.raises(ValueError, match="power of two"):
        extract_spectral_features(make_tone(300), 16000, n_fft=500)


def test_spectral_features_reject_noninteger_fft_size():
    with pytest.raises(ValueError, match="integer power"):
        extract_spectral_features(make_tone(300), 16000, n_fft=512.5)
