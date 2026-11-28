import numpy as np
import pytest

from hre.feature_transforms import (
    cepstral_mean_variance_normalize,
    delta_features,
    mfcc_feature_stack,
)


def test_cmvn_centers_and_scales_nonconstant_columns():
    values = np.array([[1.0, 4.0], [2.0, 4.0], [3.0, 4.0]])
    result = cepstral_mean_variance_normalize(values)
    assert np.allclose(result.mean(axis=0), [0.0, 0.0], atol=1e-7)
    assert np.std(result[:, 0]) == pytest.approx(1.0)
    assert np.all(result[:, 1] == 0.0)


def test_cmvn_does_not_amplify_constant_column():
    values = np.full((5, 2), 7.0)
    result = cepstral_mean_variance_normalize(values)
    assert np.all(np.isfinite(result))
    assert np.all(result == 0.0)


def test_delta_of_linear_ramp_is_constant_interior():
    values = np.arange(12, dtype=np.float32)[:, None]
    result = delta_features(values, window=2)
    assert np.allclose(result[2:-2, 0], 1.0)


def test_delta_preserves_shape_and_finite_edges():
    values = np.column_stack([np.arange(8), np.arange(8) ** 2])
    result = delta_features(values)
    assert result.shape == values.shape
    assert np.all(np.isfinite(result))


def test_feature_stack_dimensions_are_explicit():
    values = np.ones((10, 13), dtype=np.float32)
    assert mfcc_feature_stack(values).shape == (10, 39)
    assert mfcc_feature_stack(values, include_delta_deltas=False).shape == (10, 26)
    assert mfcc_feature_stack(values, include_deltas=False, include_delta_deltas=False).shape == (10, 13)


def test_feature_stack_rejects_delta_delta_without_delta():
    with pytest.raises(ValueError, match="require"):
        mfcc_feature_stack(np.ones((3, 2)), include_deltas=False,
                           include_delta_deltas=True)


@pytest.mark.parametrize("bad", [np.array([]), np.ones(3), np.array([[np.nan]])])
def test_transforms_reject_invalid_feature_matrices(bad):
    with pytest.raises(ValueError):
        delta_features(bad)


def test_cmvn_rejects_invalid_variance_floor():
    with pytest.raises(ValueError):
        cepstral_mean_variance_normalize(np.ones((2, 2)), variance_floor=0)

def test_delta_rejects_boolean_window_and_cmvn_complex_floor():
    with pytest.raises(ValueError, match="window"):
        delta_features(np.ones((3, 2)), window=True)
    with pytest.raises(ValueError, match="variance_floor"):
        cepstral_mean_variance_normalize(np.ones((3, 2)), variance_floor=1e-8 + 1j)
