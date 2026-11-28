import numpy as np
import pytest

from hre.quality import inspect_audio_quality


def test_quality_reports_clipping_without_making_a_verdict():
    signal = np.concatenate([
        np.zeros(400, dtype=np.float32),
        np.ones(100, dtype=np.float32),
    ])
    result = inspect_audio_quality(signal, 16000)
    assert result.peak_amplitude == pytest.approx(1.0)
    assert result.clipped_sample_fraction == pytest.approx(0.2)
    assert 0.0 <= result.low_energy_frame_fraction <= 1.0


def test_quality_reports_dc_offset():
    result = inspect_audio_quality(np.full(500, 0.1), 16000)
    assert result.dc_offset == pytest.approx(0.1)


def test_quality_rejects_non_finite_input():
    with pytest.raises(ValueError, match="non-finite"):
        inspect_audio_quality(np.array([0.0, np.inf]), 16000)


def test_quality_rejects_complex_audio():
    with pytest.raises(ValueError, match="Complex-valued"):
        inspect_audio_quality(np.array([1 + 1j, 2 + 2j]), 16000)


def test_quality_rejects_nonfinite_threshold():
    with pytest.raises(ValueError, match="finite"):
        inspect_audio_quality(np.ones(400), 16000,
                              low_energy_threshold=float("nan"))

def test_quality_rejects_complex_and_non_numeric_thresholds():
    with pytest.raises(ValueError, match="Clipping threshold"):
        inspect_audio_quality(np.ones(400), 16000, clipping_threshold=0.9 + 0.1j)
    with pytest.raises(ValueError, match="Low-energy threshold"):
        inspect_audio_quality(np.ones(400), 16000, low_energy_threshold="0.01")
