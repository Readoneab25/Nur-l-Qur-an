import numpy as np
import pytest

from hre.dtw import dtw_distance


def test_identical_sequences_have_zero_cost():
    sequence = np.array([[0.0, 1.0], [1.0, 0.0], [0.5, 0.5]])
    result = dtw_distance(sequence, sequence)
    assert result.normalized_cost == pytest.approx(0.0)
    assert result.path_length == 3


def test_dtw_handles_different_speeds_with_repeated_frames():
    reference = np.array([[0.0], [1.0], [2.0], [3.0]])
    slower = np.array([[0.0], [0.0], [1.0], [2.0], [2.0], [3.0]])
    result = dtw_distance(reference, slower, window=3)
    assert result.normalized_cost == pytest.approx(0.0)
    assert result.reference_frames == 4
    assert result.comparison_frames == 6


def test_dtw_rejects_mismatched_feature_dimensions():
    with pytest.raises(ValueError, match="dimensions"):
        dtw_distance(np.ones((3, 2)), np.ones((4, 3)))


def test_dtw_rejects_empty_and_non_finite_features():
    with pytest.raises(ValueError):
        dtw_distance(np.empty((0, 2)), np.ones((2, 2)))
    with pytest.raises(ValueError, match="non-finite"):
        dtw_distance(np.array([[np.nan]]), np.array([[0.0]]))


def test_dtw_expands_window_enough_to_reach_unequal_sequence_endpoints():
    # Even a zero extra window must allow the unavoidable length difference.
    result = dtw_distance(np.ones((5, 2)), np.ones((1, 2)), window=0)
    assert result.normalized_cost == pytest.approx(0.0)
    assert result.path_length == 5


def test_dtw_rejects_negative_window():
    with pytest.raises(ValueError, match="non-negative"):
        dtw_distance(np.ones((2, 2)), np.ones((2, 2)), window=-1)


def test_dtw_stops_when_band_exceeds_compute_budget():
    reference = np.ones((100, 2))
    comparison = np.ones((100, 2))
    with pytest.raises(ValueError, match="limit"):
        dtw_distance(reference, comparison, window=50, max_cells=100)

def test_dtw_rejects_complex_features_and_boolean_budgets():
    with pytest.raises(ValueError, match="real-valued"):
        dtw_distance(np.array([[1 + 1j]]), np.array([[1 + 1j]]))
    with pytest.raises(ValueError, match="window"):
        dtw_distance(np.ones((2, 1)), np.ones((2, 1)), window=True)
    with pytest.raises(ValueError, match="max_cells"):
        dtw_distance(np.ones((2, 1)), np.ones((2, 1)), max_cells=True)
