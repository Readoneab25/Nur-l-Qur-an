"""Deterministic framing and MFCC-style features (research use only)."""

from __future__ import annotations

import numpy as np
from scipy.fft import dct

from .preprocess import prepare_for_features


def _hz_to_mel(frequency: np.ndarray | float) -> np.ndarray:
    return 2595.0 * np.log10(1.0 + np.asarray(frequency) / 700.0)


def _mel_to_hz(mel: np.ndarray) -> np.ndarray:
    return 700.0 * (10.0 ** (mel / 2595.0) - 1.0)


def frame_signal(
    samples: np.ndarray,
    sample_rate: int,
    *,
    frame_ms: float = 25.0,
    hop_ms: float = 10.0,
    max_frames: int = 10_000,
) -> np.ndarray:
    """Return overlapping, zero-padded frames as (frame_count, frame_length).

    max_frames bounds the indexing allocation for untrusted or accidentally
    oversized inputs. Increase it deliberately for long-form offline research.
    """
    raw_signal = np.asarray(samples)
    if np.iscomplexobj(raw_signal):
        raise ValueError("Complex-valued audio is not supported.")
    if raw_signal.ndim != 1 or raw_signal.size == 0:
        raise ValueError("Expected a non-empty mono signal.")
    if not np.issubdtype(raw_signal.dtype, np.number):
        raise ValueError("Audio samples must use a numeric dtype.")
    if not np.all(np.isfinite(raw_signal)):
        raise ValueError("Signal contains non-finite values.")
    if (not isinstance(sample_rate, (int, np.integer))
            or isinstance(sample_rate, (bool, np.bool_)) or sample_rate <= 0):
        raise ValueError("sample_rate must be a positive integer.")
    if (isinstance(frame_ms, (bool, np.bool_)) or not isinstance(frame_ms, (int, float, np.number))
            or isinstance(hop_ms, (bool, np.bool_)) or not isinstance(hop_ms, (int, float, np.number))
            or not np.isreal(frame_ms) or not np.isreal(hop_ms)
            or not np.isfinite(frame_ms) or not np.isfinite(hop_ms)
            or frame_ms <= 0 or hop_ms <= 0):
        raise ValueError("Frame and hop durations must be finite and positive.")
    if (not isinstance(max_frames, (int, np.integer))
            or isinstance(max_frames, (bool, np.bool_)) or max_frames <= 0):
        raise ValueError("max_frames must be a positive integer.")

    frame_length = max(1, int(round(sample_rate * frame_ms / 1000.0)))
    hop_length = max(1, int(round(sample_rate * hop_ms / 1000.0)))
    frame_count = (
        1 if raw_signal.size < frame_length
        else 1 + int(np.ceil((raw_signal.size - frame_length) / hop_length))
    )
    if frame_count > max_frames:
        raise ValueError(
            f"Audio requires {frame_count:,} frames; limit is {max_frames:,}."
        )
    signal = np.asarray(raw_signal, dtype=np.float64)
    if signal.size < frame_length:
        signal = np.pad(signal, (0, frame_length - signal.size))
    padded_length = (frame_count - 1) * hop_length + frame_length
    if padded_length > signal.size:
        signal = np.pad(signal, (0, padded_length - signal.size))

    indices = (
        np.arange(frame_length)[None, :]
        + hop_length * np.arange(frame_count)[:, None]
    )
    return signal[indices]


def mel_filterbank(
    sample_rate: int,
    *,
    n_fft: int = 512,
    n_mels: int = 26,
    low_hz: float = 50.0,
    high_hz: float | None = None,
) -> np.ndarray:
    """Build triangular mel filters over the non-negative FFT frequencies."""
    if (not isinstance(sample_rate, (int, np.integer))
            or isinstance(sample_rate, (bool, np.bool_))
            or sample_rate <= 0
            or not isinstance(n_fft, (int, np.integer))
            or isinstance(n_fft, (bool, np.bool_))
            or n_fft < 16
            or not isinstance(n_mels, (int, np.integer))
            or isinstance(n_mels, (bool, np.bool_))
            or n_mels < 3):
        raise ValueError("Invalid mel filterbank configuration.")
    nyquist = sample_rate / 2.0
    if (isinstance(low_hz, (bool, np.bool_))
            or not isinstance(low_hz, (int, float, np.number)) or not np.isreal(low_hz)):
        raise ValueError("low_hz must be a finite number.")
    if high_hz is not None and (
            isinstance(high_hz, (bool, np.bool_))
            or not isinstance(high_hz, (int, float, np.number))
            or not np.isreal(high_hz)):
        raise ValueError("high_hz must be a finite number when supplied.")
    high = nyquist if high_hz is None else float(high_hz)
    if (not np.isfinite(low_hz) or not np.isfinite(high)
            or not 0 <= low_hz < high <= nyquist):
        raise ValueError("Mel frequency bounds must be finite and within Nyquist.")

    mel_points = np.linspace(_hz_to_mel(low_hz), _hz_to_mel(high), n_mels + 2)
    hz_points = _mel_to_hz(mel_points)
    bins = np.floor((n_fft + 1) * hz_points / sample_rate).astype(int)
    bins = np.clip(bins, 0, n_fft // 2)

    filters = np.zeros((n_mels, n_fft // 2 + 1), dtype=np.float64)
    for index in range(n_mels):
        left, center, right = bins[index : index + 3]
        if not left < center < right:
            continue
        filters[index, left:center] = (
            np.arange(left, center) - left
        ) / float(center - left)
        filters[index, center:right] = (
            right - np.arange(center, right)
        ) / float(right - center)

    if not np.all(np.any(filters > 0, axis=1)):
        raise ValueError(
            "FFT resolution is too low for the requested mel filterbank."
        )
    return filters


def mfcc_features(
    samples: np.ndarray,
    sample_rate: int,
    *,
    n_mfcc: int = 13,
    n_mels: int = 26,
    n_fft: int = 512,
    frame_ms: float = 25.0,
    hop_ms: float = 10.0,
    preemphasis: float = 0.97,
) -> np.ndarray:
    """Compute MFCC-style frame features without a learned model.

    This is a generic acoustic descriptor, not an Arabic phoneme classifier.
    Coefficients are returned as (frames, coefficients).
    """
    if (not isinstance(n_mfcc, (int, np.integer)) or isinstance(n_mfcc, (bool, np.bool_))
            or not isinstance(n_mels, (int, np.integer)) or isinstance(n_mels, (bool, np.bool_))
            or n_mfcc < 2 or n_mfcc > n_mels):
        raise ValueError("n_mfcc must be between 2 and n_mels.")
    if (not isinstance(n_fft, (int, np.integer)) or isinstance(n_fft, (bool, np.bool_))
            or n_fft < 16 or n_fft & (n_fft - 1)):
        raise ValueError("n_fft must be a power of two and at least 16.")

    prepared = prepare_for_features(samples, emphasis=preemphasis)
    frames = frame_signal(
        prepared, sample_rate, frame_ms=frame_ms, hop_ms=hop_ms
    )
    if frames.shape[1] > n_fft:
        raise ValueError("n_fft must be at least as large as the analysis frame.")

    window = np.hamming(frames.shape[1])
    windowed = frames * window[None, :]
    spectrum = np.abs(np.fft.rfft(windowed, n=n_fft, axis=1)) ** 2
    filters = mel_filterbank(sample_rate, n_fft=n_fft, n_mels=n_mels)
    mel_energy = spectrum @ filters.T
    log_energy = np.log(np.maximum(mel_energy, 1e-10))
    coefficients = dct(log_energy, type=2, axis=1, norm="ortho")[:, :n_mfcc]

    if not np.all(np.isfinite(coefficients)):
        raise ValueError("Feature extraction produced non-finite values.")
    return coefficients.astype(np.float32)


def frame_rms(
    samples: np.ndarray,
    sample_rate: int,
    *,
    frame_ms: float = 25.0,
    hop_ms: float = 10.0,
) -> np.ndarray:
    """Compute frame-level RMS energy for exploratory segmentation."""
    frames = frame_signal(
        samples, sample_rate, frame_ms=frame_ms, hop_ms=hop_ms
    )
    return np.sqrt(np.mean(frames**2, axis=1)).astype(np.float32)
