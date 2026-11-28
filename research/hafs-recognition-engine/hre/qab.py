"""Safe, metadata-only reader for the QUD Quran Alignment Benchmark v1.

Only the CC BY 4.0 annotation metadata is parsed. The dataset's audio is
explicitly outside that licence and is never downloaded or approved here.
Word timestamps are alignment labels, NOT pronunciation-error judgements.
"""
from __future__ import annotations

from dataclasses import dataclass
import math
import re
from typing import Any, Mapping, Sequence

WORD_ID_RE = re.compile(r"^(?P<surah>\d+):(?P<ayah>\d+):(?P<word>\d+)$")
FORMULA_ID_RE = re.compile(r"^(?:Basmala|Isti'adha):(?P<index>\d+)$")


@dataclass(frozen=True)
class CorpusIssue:
    path: str
    message: str


def _finite_number(value: Any) -> bool:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        return math.isfinite(value)
    except (OverflowError, TypeError, ValueError):
        return False


def validate_word_id(value: Any) -> bool:
    """Check token shape only; reference-text crosswalk validation is separate."""
    if not isinstance(value, str):
        return False
    match = WORD_ID_RE.fullmatch(value)
    if match:
        return all(int(match.group(k)) >= 1 for k in ("surah", "ayah", "word")) and int(match.group("surah")) <= 114
    formula = FORMULA_ID_RE.fullmatch(value)
    return bool(formula and int(formula.group("index")) >= 1)


def validate_qab_record(record: Mapping[str, Any]) -> list[CorpusIssue]:
    """Validate QAB v1 annotation structure without reading or fetching audio."""
    if not isinstance(record, Mapping):
        return [CorpusIssue("$", "record must be an object")]
    issues: list[CorpusIssue] = []
    for key in ("id", "riwayah", "duration_s", "truth", "segments"):
        if key not in record:
            issues.append(CorpusIssue(key, "required field is missing"))
    if issues:
        return issues
    if not isinstance(record["id"], str) or not record["id"].strip():
        issues.append(CorpusIssue("id", "must be a non-empty recording identifier"))
    if record["riwayah"] != "hafs_an_asim":
        issues.append(CorpusIssue("riwayah", "v1 only accepts explicitly declared hafs_an_asim"))
    duration = record["duration_s"]
    if not _finite_number(duration) or duration <= 0:
        issues.append(CorpusIssue("duration_s", "must be a positive finite number"))

    truth = record["truth"]
    if not isinstance(truth, Mapping):
        issues.append(CorpusIssue("truth", "must be an object"))
        return issues
    words = truth.get("words")
    if not isinstance(words, list) or not words:
        issues.append(CorpusIssue("truth.words", "must be a non-empty list"))
    else:
        previous_start = -1.0
        for i, word in enumerate(words):
            path = f"truth.words[{i}]"
            if not isinstance(word, Mapping):
                issues.append(CorpusIssue(path, "must be an object"))
                continue
            token = word.get("word")
            start, end = word.get("start_s"), word.get("end_s")
            if not validate_word_id(token):
                issues.append(CorpusIssue(path + ".word", "invalid Hafs word/formula identifier"))
            if not _finite_number(start) or not _finite_number(end):
                issues.append(CorpusIssue(path, "timestamps must be finite numbers"))
                continue
            if start < 0 or end <= start:
                issues.append(CorpusIssue(path, "requires 0 <= start_s < end_s"))
            if _finite_number(duration) and end > duration + 1e-6:
                issues.append(CorpusIssue(path, "word timestamp exceeds recording duration"))
            if start < previous_start:
                issues.append(CorpusIssue(path + ".start_s", "word instances must be ordered by audio time"))
            previous_start = start

    non_quran = truth.get("non_quran", [])
    if not isinstance(non_quran, list):
        issues.append(CorpusIssue("truth.non_quran", "must be a list"))
    else:
        for i, span in enumerate(non_quran):
            path = f"truth.non_quran[{i}]"
            if not isinstance(span, Mapping):
                issues.append(CorpusIssue(path, "must be an object"))
                continue
            start, end = span.get("start_s"), span.get("end_s")
            if not _finite_number(start) or not _finite_number(end):
                issues.append(CorpusIssue(path, "timestamps must be finite numbers"))
            elif start < 0 or end <= start or (_finite_number(duration) and end > duration + 1e-6):
                issues.append(CorpusIssue(path, "invalid non-Quran time span"))

    segments = record["segments"]
    if not isinstance(segments, list):
        issues.append(CorpusIssue("segments", "must be a list"))
    else:
        previous_start = -1.0
        previous_end = -1.0
        for i, segment in enumerate(segments):
            path = f"segments[{i}]"
            if not isinstance(segment, Mapping):
                issues.append(CorpusIssue(path, "must be an object"))
                continue
            start, end = segment.get("start_s"), segment.get("end_s")
            if not _finite_number(start) or not _finite_number(end):
                issues.append(CorpusIssue(path, "timestamps must be finite numbers"))
                continue
            if start < 0 or end <= start or (_finite_number(duration) and end > duration + 1e-6):
                issues.append(CorpusIssue(path, "invalid segment time span"))
            if start < previous_start:
                issues.append(CorpusIssue(path + ".start_s", "segments must be ordered by start time"))
            if previous_end >= 0 and start < previous_end - 0.5 - 1e-6:
                issues.append(CorpusIssue(path + ".start_s", "consecutive segments may overlap by at most 0.5 seconds"))
            previous_start, previous_end = start, end
            if not validate_word_id(segment.get("first_word")):
                issues.append(CorpusIssue(path + ".first_word", "invalid word identifier"))
            if not validate_word_id(segment.get("last_word")):
                issues.append(CorpusIssue(path + ".last_word", "invalid word identifier"))
    return issues


def qab_annotations_are_reusable(record: Mapping[str, Any], *, attribution_recorded: bool) -> bool:
    """CC BY annotation metadata can be reused with required attribution."""
    return not validate_qab_record(record) and attribution_recorded is True


def qab_audio_processing_allowed(*, separate_audio_permission_verified: bool) -> bool:
    """The annotation licence never grants audio rights."""
    return separate_audio_permission_verified is True
