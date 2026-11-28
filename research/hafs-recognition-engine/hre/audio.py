"""Audio loading and normalization helpers for the HRE research lab."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Union

import numpy as np
from scipy.io import wavfile


PathLike = Union[str, Path]


@dataclass(frozen=True)
class AudioSignal:
    samples: np.ndarray
    sample_rate: int

    @property
    def duration_seconds(self) -> float:
        return float(self.samples.size / self.sample_rate)


def pcm_to_float(samples: np.ndarray) -> np.ndarray:
    """Convert common PCM integer or float arrays to finite float32 in [-1, 1]."""
    values = np.asarray(samples)

    if values.size == 0:
        raise ValueError("Audio contains no samples.")
    if np.issubdtype(values.dtype, np.unsignedinteger):
        info = np.iinfo(values.dtype)
        midpoint = (info.max + 1) / 2.0
        converted = (values.astype(np.float64) - midpoint) / midpoint
    elif np.issubdtype(values.dtype, np.signedinteger):
        info = np.iinfo(values.dtype)
        scale = float(max(abs(info.min), info.max))
        converted = values.astype(np.float64) / scale
    elif np.issubdtype(values.dtype, np.floating):
        converted = values.astype(np.float64)
    else:
        raise ValueError(f"Unsupported audio sample type: {values.dtype}")

    if not np.all(np.isfinite(converted)):
        raise ValueError("Audio contains NaN or infinite samples.")

    return np.clip(converted, -1.0, 1.0).astype(np.float32)


def load_wav(
    path: PathLike,
    *,
    max_duration_seconds: float = 60.0,
    min_sample_rate: int = 8_000,
    max_sample_rate: int = 48_000,
    max_file_bytes: int = 64 * 1024 * 1024,
) -> AudioSignal:
    """Load a WAV file, downmix channels, and validate size/rate.

    Resampling is intentionally not performed here: silently changing the
    sampling rate without a proper anti-aliasing filter would corrupt features.
    """
    file_path = Path(path)
    if not file_path.is_file():
        raise FileNotFoundError(file_path)
    if (isinstance(max_duration_seconds, (bool, np.bool_))
            or not isinstance(max_duration_seconds, (int, float, np.number))
            or not np.isreal(max_duration_seconds)
            or not np.isfinite(max_duration_seconds) or max_duration_seconds <= 0):
        raise ValueError("max_duration_seconds must be finite and positive.")
    if (not isinstance(max_file_bytes, (int, np.integer))
            or isinstance(max_file_bytes, (bool, np.bool_)) or max_file_bytes <= 0):
        raise ValueError("max_file_bytes must be a positive integer.")
    if (not isinstance(min_sample_rate, (int, np.integer))
            or isinstance(min_sample_rate, (bool, np.bool_))
            or not isinstance(max_sample_rate, (int, np.integer))
            or isinstance(max_sample_rate, (bool, np.bool_))
            or min_sample_rate <= 0 or max_sample_rate < min_sample_rate):
        raise ValueError("Invalid sample-rate limits.")
    # Reject oversized files before scipy allocates an array for their payload.
    file_size = file_path.stat().st_size
    if file_size > max_file_bytes:
        raise ValueError(
            f"WAV file is {file_size:,} bytes; limit is {max_file_bytes:,}."
        )

    sample_rate, raw = wavfile.read(file_path)
    if not isinstance(sample_rate, (int, np.integer)) or sample_rate <= 0:
        raise ValueError("Invalid WAV sample rate.")
    if not min_sample_rate <= sample_rate <= max_sample_rate:
        raise ValueError(
            f"Sample rate must be between {min_sample_rate} and {max_sample_rate} Hz."
        )
    if raw.ndim == 2:
        if raw.shape[1] not in (1, 2):
            raise ValueError("Only mono or stereo WAV files are supported.")
    elif raw.ndim != 1:
        raise ValueError("Audio must be mono or stereo.")

    # Check duration before float64 normalization allocates a second large array.
    duration = raw.shape[0] / float(sample_rate)
    if duration <= 0:
        raise ValueError("Audio duration must be greater than zero.")
    if duration > max_duration_seconds:
        raise ValueError(
            f"Audio exceeds the {max_duration_seconds:g}-second research limit."
        )

    samples = pcm_to_float(raw)
    if samples.ndim == 2:
        samples = samples.mean(axis=1, dtype=np.float32)

    if not np.any(np.abs(samples) > 1e-7):
        raise ValueError("Audio is silent or below the supported signal level.")

    return AudioSignal(
        samples=np.ascontiguousarray(samples, dtype=np.float32),
        sample_rate=int(sample_rate),
    )
