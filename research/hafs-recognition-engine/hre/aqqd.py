"""Conservative metadata reader for AQQD-style filenames.

This module does not download audio, infer Hafs from 'Asim al-Kufi, or
approve recordings for use. It only extracts identifiers for a human-reviewed
inventory. Standard library only.
"""
from __future__ import annotations

import argparse
import csv
import re
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Iterable, Optional

AQQD_FILENAME_RE = re.compile(
    r"^R(?P<reciter>\d+)_S(?P<qiraat>\d+)_Surah_(?P<surah>\d+)"
    r"_Aya\s*(?P<ayah>\d+)_C(?P<clip>\d+)\.wav$",
    re.IGNORECASE,
)

# AQQD's paper identifies S5 as the "'Asim al-Kufi" category. This is
# deliberately NOT treated as proof of the Hafs riwayah.
ASIM_QIRAAT_CODE = "S5"
REQUIRED_HAFS_RIWAYAH = "Hafs_an_Asim"


@dataclass(frozen=True)
class AQQDRecord:
    filename: str
    reciter_id: str
    qiraat_code: str
    surah_number: int
    ayah_number: int
    clip_number: int
    asim_category_candidate: bool
    narration_status: str = "unverified"


def parse_aqqd_filename(filename: str) -> AQQDRecord:
    """Parse one documented AQQD filename; reject ambiguous/unexpected names."""
    if not isinstance(filename, str) or not filename or Path(filename).name != filename:
        raise ValueError("Expected a plain filename, not a path.")
    match = AQQD_FILENAME_RE.fullmatch(filename)
    if match is None:
        raise ValueError(f"Unsupported AQQD filename: {filename!r}")

    values = match.groupdict()
    surah = int(values["surah"])
    ayah = int(values["ayah"])
    if not 1 <= surah <= 114:
        raise ValueError("Surah number must be between 1 and 114.")
    if ayah < 1:
        raise ValueError("Ayah number must be positive.")

    qiraat_code = f"S{int(values['qiraat'])}"
    return AQQDRecord(
        filename=filename,
        reciter_id=f"R{int(values['reciter']):03d}",
        qiraat_code=qiraat_code,
        surah_number=surah,
        ayah_number=ayah,
        clip_number=int(values["clip"]),
        asim_category_candidate=qiraat_code == ASIM_QIRAAT_CODE,
    )


def hafs_reference_gate(
    record: AQQDRecord,
    *,
    verified_riwayah: Optional[str],
    rights_reviewed: bool,
    teacher_reviewed: bool,
) -> bool:
    """Fail closed: all independent approvals are required for Hafs use."""
    return (
        record.asim_category_candidate
        and verified_riwayah == REQUIRED_HAFS_RIWAYAH
        and rights_reviewed is True
        and teacher_reviewed is True
    )


def inventory_filenames(filenames: Iterable[str]) -> list[AQQDRecord]:
    """Parse filenames deterministically; fail rather than silently skip files."""
    return [parse_aqqd_filename(name) for name in sorted(filenames)]


def _main() -> int:
    parser = argparse.ArgumentParser(
        description="Create a metadata-only AQQD filename inventory; no audio is copied."
    )
    parser.add_argument("directory", type=Path, help="Directory containing AQQD WAV files")
    parser.add_argument("--output", type=Path, required=True, help="Destination CSV")
    args = parser.parse_args()

    if not args.directory.is_dir():
        parser.error("directory must exist and be a directory")
    files = sorted(p.name for p in args.directory.iterdir() if p.is_file() and p.suffix.lower() == ".wav")
    records = inventory_filenames(files)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    columns = [
        "filename", "reciter_id", "qiraat_code", "surah_number",
        "ayah_number", "clip_number", "asim_category_candidate", "narration_status"
    ]
    with args.output.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns)
        writer.writeheader()
        writer.writerows(asdict(record) for record in records)
    print(f"Indexed {len(records)} WAV filenames. No audio was copied or approved.")
    return 0


if __name__ == "__main__":
    raise SystemExit(_main())
