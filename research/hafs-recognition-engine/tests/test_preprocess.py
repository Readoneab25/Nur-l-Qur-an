import numpy as np
import pytest

from hre.preprocess import pre_emphasis, prepare_for_features, remove_dc_offset


def test_dc_offset_is_removed():
    signal = np.array([2.0, 2.5, 1.5, 2.0], dtype=np.float32)
    result = remove_dc_offset(signal)
    assert np.mean(result) == pytest.approx(0.0, abs=1e-7)


def test_pre_emphasis_preserves_first_sample_and_filters_next():
    signal = np.array([1.0, 1.0, 1.0], dtype=np.float32)
    result = pre_emphasis(signal, 0.9)
    assert result[0] == pytest.approx(1.0)
    assert result[1] == pytest.approx(0.1)
    assert result[2] == pytest.approx(0.1)


def test_pre_emphasis_rejects_invalid_coefficient():
    with pytest.raises(ValueError, match="coefficient"):
        pre_emphasis(np.ones(4), 1.0)


def test_preprocessing_does_not_apply_automatic_gain():
    signal = np.array([0.0, 0.2, 0.0, -0.2], dtype=np.float32)
    result = prepare_for_features(signal, emphasis=0.0)
    assert np.max(np.abs(result)) == pytest.approx(0.2)


def test_preprocessing_rejects_complex_audio():
    with pytest.raises(ValueError, match="Complex-valued"):
        remove_dc_offset(np.array([1 + 2j, 2 + 3j]))

def test_pre_emphasis_rejects_complex_audio_and_boolean_coefficient():
    with pytest.raises(ValueError, match="Complex-valued"):
        pre_emphasis(np.array([1 + 1j, 2 + 2j]))
    with pytest.raises(ValueError, match="coefficient"):
        pre_emphasis(np.ones(4), True)
