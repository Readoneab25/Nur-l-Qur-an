"""Recording-quality measurements to explain uncertain acoustic results."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .features import frame_rms


@dataclass(frozen=True)
class AudioQuality:
    peak_amplitude: float
    rms_amplitude: float
    dc_offset: float
    clipped_sample_fraction: float
    low_energy_frame_fraction: float


def inspect_audio_quality(
    samples: np.ndarray,
    sample_rate: int,
    *,
    clipping_threshold: float = 0.999,
    low_energy_threshold: float = 0.003,
) -> AudioQuality:
    """Measure simple recording conditions without declaring audio good/bad.

    Thresholds are descriptive defaults, not calibrated microphone pass/fail
    criteria. They should be tuned only against documented recording tests.
    """
    raw_signal = np.asarray(samples)
    if np.iscomplexobj(raw_signal):
        raise ValueError("Complex-valued audio is not supported.")
    signal = np.asarray(raw_signal, dtype=np.float64)
    if signal.ndim != 1 or signal.size == 0:
        raise ValueError("Expected a non-empty mono signal.")
    if not np.all(np.isfinite(signal)):
        raise ValueError("Signal contains non-finite values.")
    if (not isinstance(sample_rate, (int, np.integer))
            or isinstance(sample_rate, (bool, np.bool_)) or sample_rate <= 0):
        raise ValueError("Sample rate must be a positive integer.")
    if (isinstance(clipping_threshold, (bool, np.bool_))
            or not isinstance(clipping_threshold, (int, float, np.number))
            or not np.isreal(clipping_threshold)
            or not np.isfinite(clipping_threshold)
            or not 0.0 < clipping_threshold <= 1.0):
        raise ValueError("Clipping threshold must be in (0, 1].")
    if (isinstance(low_energy_threshold, (bool, np.bool_))
            or not isinstance(low_energy_threshold, (int, float, np.number))
            or not np.isreal(low_energy_threshold)
            or not np.isfinite(low_energy_threshold) or low_energy_threshold < 0):
        raise ValueError("Low-energy threshold must be finite and non-negative.")

    rms_frames = frame_rms(signal.astype(np.float32), sample_rate)
    return AudioQuality(
        peak_amplitude=float(np.max(np.abs(signal))),
        rms_amplitude=float(np.sqrt(np.mean(signal**2))),
        dc_offset=float(np.mean(signal)),
        clipped_sample_fraction=float(
            np.mean(np.abs(signal) >= clipping_threshold)
        ),
        low_energy_frame_fraction=float(
            np.mean(rms_frames < low_energy_threshold)
        ),
    )
