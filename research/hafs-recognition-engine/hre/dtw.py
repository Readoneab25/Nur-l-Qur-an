"""Constrained Dynamic Time Warping for feature-sequence experiments."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class DTWResult:
    normalized_cost: float
    path_length: int
    reference_frames: int
    comparison_frames: int


def _validate_sequence(sequence: np.ndarray, name: str) -> np.ndarray:
    array = np.asarray(sequence)
    if np.iscomplexobj(array):
        raise ValueError(f"{name} must contain real-valued features.")
    if not np.issubdtype(array.dtype, np.number):
        raise ValueError(f"{name} must use a numeric dtype.")
    if array.ndim != 2 or array.shape[0] == 0 or array.shape[1] == 0:
        raise ValueError(f"{name} must be a non-empty 2D feature matrix.")
    if not np.all(np.isfinite(array)):
        raise ValueError(f"{name} contains non-finite values.")
    return array


def dtw_distance(
    reference: np.ndarray,
    comparison: np.ndarray,
    *,
    window: int = 50,
    max_cells: int = 5_000_000,
) -> DTWResult:
    """Compute Euclidean-cost DTW using rolling rows and recover path length.

    The Sakoe-Chiba-style window limits timing distortion. A path is not
    returned to keep memory use bounded. The normalized cost is a comparison
    statistic only; it is not a probability or pronunciation confidence.
    """
    ref = _validate_sequence(reference, "reference")
    test = _validate_sequence(comparison, "comparison")
    if ref.shape[1] != test.shape[1]:
        raise ValueError("Feature dimensions must match.")

    n, m = ref.shape[0], test.shape[0]
    minimum_window = abs(n - m)
    if max(n, m) > max_cells:
        raise ValueError("DTW path length cannot fit within the configured cell budget.")
    if (not isinstance(window, (int, np.integer))
            or isinstance(window, (bool, np.bool_)) or window < 0):
        raise ValueError("DTW window must be a non-negative integer.")
    if (not isinstance(max_cells, (int, np.integer))
            or isinstance(max_cells, (bool, np.bool_)) or max_cells <= 0):
        raise ValueError("max_cells must be a positive integer.")
    # A path must be able to reach the end even when sequence lengths differ.
    # The extra 50 frames (500 ms at the default 10 ms hop) bound work for
    # similar-length recordings while still permitting modest timing variation.
    radius = max(minimum_window, int(window))
    estimated_cells = sum(
        max(0, min(m, i + radius) - max(1, i - radius) + 1)
        for i in range(1, n + 1)
    )
    if estimated_cells > max_cells:
        raise ValueError(
            f"DTW band requires {estimated_cells:,} cells; limit is {max_cells:,}."
        )

    # Cast only after the cell budget is approved, avoiding an unnecessary
    # full-size float64 copy for oversized/untrusted feature matrices.
    ref = np.asarray(ref, dtype=np.float64)
    test = np.asarray(test, dtype=np.float64)

    previous_cost = np.full(m + 1, np.inf, dtype=np.float64)
    previous_length = np.zeros(m + 1, dtype=np.int32)
    previous_cost[0] = 0.0

    for i in range(1, n + 1):
        current_cost = np.full(m + 1, np.inf, dtype=np.float64)
        current_length = np.zeros(m + 1, dtype=np.int32)
        start = max(1, i - radius)
        end = min(m, i + radius)

        for j in range(start, end + 1):
            local = float(np.linalg.norm(ref[i - 1] - test[j - 1]))
            candidates = (
                (previous_cost[j - 1], previous_length[j - 1]),
                (previous_cost[j], previous_length[j]),
                (current_cost[j - 1], current_length[j - 1]),
            )
            best_cost, best_length = min(candidates, key=lambda item: item[0])
            if np.isfinite(best_cost):
                current_cost[j] = best_cost + local
                current_length[j] = best_length + 1

        previous_cost = current_cost
        previous_length = current_length

    total = previous_cost[m]
    length = int(previous_length[m])
    if not np.isfinite(total) or length == 0:
        raise ValueError("No valid DTW alignment exists.")

    return DTWResult(
        normalized_cost=float(total / length),
        path_length=length,
        reference_frames=n,
        comparison_frames=m,
    )
