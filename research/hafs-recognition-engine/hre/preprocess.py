"""Conservative signal preparation for acoustic experiments."""

from __future__ import annotations

import numpy as np


def remove_dc_offset(samples: np.ndarray) -> np.ndarray:
    """Remove the constant mean component without changing relative dynamics."""
    raw_signal = np.asarray(samples)
    if np.iscomplexobj(raw_signal):
        raise ValueError("Complex-valued audio is not supported.")
    signal = np.asarray(raw_signal, dtype=np.float64)
    if signal.ndim != 1 or signal.size == 0:
        raise ValueError("Expected a non-empty mono signal.")
    if not np.all(np.isfinite(signal)):
        raise ValueError("Signal contains non-finite values.")
    return (signal - np.mean(signal)).astype(np.float32)


def pre_emphasis(samples: np.ndarray, coefficient: float = 0.97) -> np.ndarray:
    """Apply a first-order pre-emphasis filter used in classic speech features.

    This is a feature-preparation experiment, not a pronunciation correction.
    The coefficient is configurable because its usefulness must be validated
    on the eventual Hafs recording set.
    """
    raw_signal = np.asarray(samples)
    if np.iscomplexobj(raw_signal):
        raise ValueError("Complex-valued audio is not supported.")
    signal = np.asarray(raw_signal, dtype=np.float64)
    if signal.ndim != 1 or signal.size == 0:
        raise ValueError("Expected a non-empty mono signal.")
    if not np.all(np.isfinite(signal)):
        raise ValueError("Signal contains non-finite values.")
    if (isinstance(coefficient, (bool, np.bool_))
            or not isinstance(coefficient, (int, float, np.number))
            or not np.isreal(coefficient)
            or not np.isfinite(coefficient) or not 0.0 <= coefficient < 1.0):
        raise ValueError("Pre-emphasis coefficient must be in [0, 1).")

    emphasized = np.empty_like(signal)
    emphasized[0] = signal[0]
    emphasized[1:] = signal[1:] - coefficient * signal[:-1]
    return emphasized.astype(np.float32)


def prepare_for_features(
    samples: np.ndarray,
    *,
    emphasis: float = 0.97,
) -> np.ndarray:
    """Remove DC and apply configurable pre-emphasis; do not auto-normalize.

    Automatic gain control can alter useful evidence such as relative energy,
    so this function deliberately preserves the recording's overall scale.
    """
    centered = remove_dc_offset(samples)
    return pre_emphasis(centered, emphasis)
