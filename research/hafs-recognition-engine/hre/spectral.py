"""Frame-level spectral descriptors for non-neural phonetic experiments."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .features import frame_signal


@dataclass(frozen=True)
class SpectralFrameFeatures:
    centroid_hz: np.ndarray
    spread_hz: np.ndarray
    skewness: np.ndarray
    kurtosis: np.ndarray
    zero_crossing_rate: np.ndarray
    rms: np.ndarray
    positive_spectral_flux: np.ndarray


def extract_spectral_features(
    samples: np.ndarray,
    sample_rate: int,
    *,
    frame_ms: float = 25.0,
    hop_ms: float = 10.0,
    n_fft: int = 512,
) -> SpectralFrameFeatures:
    """Compute interpretable per-frame spectrum statistics.

    These are descriptive measurements only. They are not phoneme labels,
    and thresholds must not be invented from synthetic signals.
    """
    if (not isinstance(n_fft, (int, np.integer))
            or isinstance(n_fft, (bool, np.bool_))
            or n_fft < 16 or n_fft & (n_fft - 1)):
        raise ValueError("n_fft must be an integer power of two and at least 16.")

    frames = frame_signal(
        samples, sample_rate, frame_ms=frame_ms, hop_ms=hop_ms
    ).astype(np.float64)
    if frames.shape[1] > n_fft:
        raise ValueError("n_fft must be at least as large as the frame length.")

    windowed = frames * np.hanning(frames.shape[1])[None, :]
    magnitude = np.abs(np.fft.rfft(windowed, n=n_fft, axis=1))
    frequencies = np.fft.rfftfreq(n_fft, d=1.0 / sample_rate)
    weight_sum = np.sum(magnitude, axis=1)
    safe_sum = np.maximum(weight_sum, 1e-12)
    weights = magnitude / safe_sum[:, None]

    centroid = np.sum(weights * frequencies[None, :], axis=1)
    variance = np.sum(
        weights * (frequencies[None, :] - centroid[:, None]) ** 2,
        axis=1,
    )
    spread = np.sqrt(np.maximum(variance, 0.0))
    safe_spread = np.maximum(spread, 1e-12)
    normalized = (
        frequencies[None, :] - centroid[:, None]
    ) / safe_spread[:, None]
    skewness = np.sum(weights * normalized**3, axis=1)
    kurtosis = np.sum(weights * normalized**4, axis=1) - 3.0

    signs = np.signbit(frames)
    zcr = np.mean(signs[:, 1:] != signs[:, :-1], axis=1)
    rms = np.sqrt(np.mean(frames**2, axis=1))

    flux = np.zeros(magnitude.shape[0], dtype=np.float64)
    if magnitude.shape[0] > 1:
        normalized_spectrum = magnitude / np.maximum(
            np.linalg.norm(magnitude, axis=1, keepdims=True), 1e-12
        )
        differences = np.diff(normalized_spectrum, axis=0)
        flux[1:] = np.sum(np.maximum(differences, 0.0) ** 2, axis=1)

    outputs = [centroid, spread, skewness, kurtosis, zcr, rms, flux]
    if not all(np.all(np.isfinite(item)) for item in outputs):
        raise ValueError("Spectral feature extraction produced non-finite values.")

    return SpectralFrameFeatures(
        centroid_hz=centroid.astype(np.float32),
        spread_hz=spread.astype(np.float32),
        skewness=skewness.astype(np.float32),
        kurtosis=kurtosis.astype(np.float32),
        zero_crossing_rate=zcr.astype(np.float32),
        rms=rms.astype(np.float32),
        positive_spectral_flux=flux.astype(np.float32),
    )
