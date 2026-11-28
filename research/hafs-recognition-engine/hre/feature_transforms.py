"""Optional deterministic transforms for acoustic feature experiments.

These transforms are comparison tools, not pronunciation classifiers. In
particular, utterance CMVN can remove useful absolute spectral information and
must be evaluated both enabled and disabled on real, reviewed recordings.
"""
from __future__ import annotations

import numpy as np


def _feature_matrix(features: np.ndarray) -> np.ndarray:
    raw_values = np.asarray(features)
    if np.iscomplexobj(raw_values):
        raise ValueError("Complex-valued features are not supported.")
    values = np.asarray(raw_values, dtype=np.float64)
    if values.ndim != 2 or values.shape[0] == 0 or values.shape[1] == 0:
        raise ValueError("Features must be a non-empty 2D matrix.")
    if not np.all(np.isfinite(values)):
        raise ValueError("Features contain non-finite values.")
    return values


def cepstral_mean_variance_normalize(
    features: np.ndarray, *, variance_floor: float = 1e-8
) -> np.ndarray:
    """Normalize each coefficient over one utterance, with a safe variance floor.

    Constant/nearly-constant columns are centered but not amplified. This is
    optional: normalization may suppress speaker/channel variation, but it can
    also suppress absolute cues relevant to a pronunciation contrast.
    """
    values = _feature_matrix(features)
    if (isinstance(variance_floor, (bool, np.bool_))
            or not isinstance(variance_floor, (int, float, np.number))
            or not np.isreal(variance_floor)
            or not np.isfinite(variance_floor) or variance_floor <= 0):
        raise ValueError("variance_floor must be a finite positive number.")
    means = np.mean(values, axis=0, keepdims=True)
    centered = values - means
    standard_deviation = np.sqrt(np.mean(centered * centered, axis=0, keepdims=True))
    safe_scale = np.where(standard_deviation >= np.sqrt(variance_floor),
                          standard_deviation, 1.0)
    result = centered / safe_scale
    return result.astype(np.float32)


def delta_features(features: np.ndarray, *, window: int = 2) -> np.ndarray:
    """Compute regression-window temporal derivatives with replicated edges.

    The output has the same shape as the input. Edge replication avoids
    introducing artificial zero-valued frames at the start and end.
    """
    values = _feature_matrix(features)
    if (not isinstance(window, (int, np.integer))
            or isinstance(window, (bool, np.bool_)) or window < 1):
        raise ValueError("window must be a positive integer.")
    padded = np.pad(values, ((window, window), (0, 0)), mode="edge")
    denominator = 2.0 * sum(offset * offset for offset in range(1, window + 1))
    derivative = np.zeros_like(values)
    for offset in range(1, window + 1):
        forward = padded[window + offset : window + offset + values.shape[0]]
        backward = padded[window - offset : window - offset + values.shape[0]]
        derivative += offset * (forward - backward)
    derivative /= denominator
    return derivative.astype(np.float32)


def mfcc_feature_stack(
    mfcc: np.ndarray,
    *,
    include_deltas: bool = True,
    include_delta_deltas: bool = True,
    cmvn: bool = False,
    delta_window: int = 2,
) -> np.ndarray:
    """Stack static MFCCs and optional first/second derivatives.

    CMVN is opt-in and applied to static MFCCs before derivative calculation.
    """
    static = _feature_matrix(mfcc).astype(np.float32)
    if cmvn:
        static = cepstral_mean_variance_normalize(static)
    parts = [static]
    if include_deltas:
        first = delta_features(static, window=delta_window)
        parts.append(first)
        if include_delta_deltas:
            parts.append(delta_features(first, window=delta_window))
    elif include_delta_deltas:
        raise ValueError("Delta-delta features require include_deltas=True.")
    return np.concatenate(parts, axis=1).astype(np.float32)
