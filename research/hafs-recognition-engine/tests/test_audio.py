import numpy as np
import pytest
from scipy.io import wavfile

from hre.audio import load_wav, pcm_to_float


def test_pcm_signed_integer_normalization():
    values = np.array([-32768, 0, 32767], dtype=np.int16)
    result = pcm_to_float(values)
    assert result.dtype == np.float32
    assert result[0] == -1.0
    assert result[1] == 0.0
    assert 0.99 < result[2] <= 1.0


def test_pcm_rejects_non_finite_float():
    with pytest.raises(ValueError, match="NaN or infinite"):
        pcm_to_float(np.array([0.0, np.nan], dtype=np.float32))


def test_load_wav_downmixes_stereo(tmp_path):
    path = tmp_path / "stereo.wav"
    samples = np.zeros((1600, 2), dtype=np.int16)
    samples[:, 0] = 1000
    samples[:, 1] = -1000
    samples[100:200, 0] = 5000
    samples[100:200, 1] = 5000
    wavfile.write(path, 16000, samples)

    result = load_wav(path)
    assert result.samples.ndim == 1
    assert result.sample_rate == 16000
    assert result.duration_seconds == pytest.approx(0.1)


def test_load_wav_rejects_silence(tmp_path):
    path = tmp_path / "silent.wav"
    wavfile.write(path, 16000, np.zeros(1600, dtype=np.int16))
    with pytest.raises(ValueError, match="silent"):
        load_wav(path)


def test_load_wav_rejects_unsupported_rate(tmp_path):
    path = tmp_path / "bad-rate.wav"
    wavfile.write(path, 4000, np.ones(1600, dtype=np.int16) * 100)
    with pytest.raises(ValueError, match="Sample rate"):
        load_wav(path)


def test_load_wav_rejects_oversized_file_before_decode(tmp_path):
    path = tmp_path / "oversized.wav"
    path.write_bytes(b"not decoded")
    with pytest.raises(ValueError, match="file is"):
        load_wav(path, max_file_bytes=4)


@pytest.mark.parametrize("duration", [0, -1, float("inf"), float("nan")])
def test_load_wav_rejects_invalid_duration_limit(tmp_path, duration):
    path = tmp_path / "valid.wav"
    wavfile.write(path, 16000, np.ones(160, dtype=np.int16) * 100)
    with pytest.raises(ValueError, match="max_duration_seconds"):
        load_wav(path, max_duration_seconds=duration)


def test_load_wav_rejects_invalid_sample_rate_bounds(tmp_path):
    path = tmp_path / "valid.wav"
    wavfile.write(path, 16000, np.ones(160, dtype=np.int16) * 100)
    with pytest.raises(ValueError, match="sample-rate limits"):
        load_wav(path, min_sample_rate=48000, max_sample_rate=8000)

def test_load_wav_rejects_boolean_configuration(tmp_path):
    path = tmp_path / "valid.wav"
    wavfile.write(path, 16000, np.ones(160, dtype=np.int16) * 100)
    with pytest.raises(ValueError, match="max_duration_seconds"):
        load_wav(path, max_duration_seconds=True)
    with pytest.raises(ValueError, match="sample-rate limits"):
        load_wav(path, min_sample_rate=True)
