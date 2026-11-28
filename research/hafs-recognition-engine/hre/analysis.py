"""High-level acoustic comparison with conservative, non-diagnostic output."""

from __future__ import annotations

from dataclasses import asdict, dataclass

import numpy as np

from .dtw import dtw_distance
from .features import mfcc_features


@dataclass(frozen=True)
class AcousticComparison:
    status: str
    normalized_cost: float
    path_length: int
    reference_frames: int
    comparison_frames: int
    interpretation: str


def compare_audio(
    reference_samples: np.ndarray,
    comparison_samples: np.ndarray,
    sample_rate: int,
) -> AcousticComparison:
    """Compare two mono recordings sampled at the same rate.

    The function intentionally returns no pass/fail judgement. Cross-speaker
    MFCC/DTW similarity is not validated as letter-level pronunciation scoring.
    """
    reference = mfcc_features(reference_samples, sample_rate)
    comparison = mfcc_features(comparison_samples, sample_rate)
    result = dtw_distance(reference, comparison)

    return AcousticComparison(
        status="EXPERIMENTAL_ONLY",
        normalized_cost=result.normalized_cost,
        path_length=result.path_length,
        reference_frames=result.reference_frames,
        comparison_frames=result.comparison_frames,
        interpretation=(
            "Acoustic sequence similarity only. This result cannot identify "
            "Arabic words or letters and must not be shown as a pronunciation "
            "correction or Tajweed judgement."
        ),
    )


def comparison_to_dict(result: AcousticComparison) -> dict[str, object]:
    return asdict(result)
