"""Structural validator for independently teacher-reviewed Hafs annotations."""
from dataclasses import dataclass
from math import isfinite
import re
from typing import Any, Mapping

ERROR_TYPES = {"correct", "substitution", "omission", "addition", "distortion", "duration", "nasalization", "uncertain", "not_assessable"}
REVIEW_OUTCOMES = {"agree", "disagree", "needs_adjudication"}
REVIEWER_ROLES = {"qualified_hafs_teacher", "arabic_phonetician"}
OPAQUE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
PRIVATE_REF_RE = re.compile(r"^private:[A-Za-z0-9_-]{1,128}$")
# Standard Kufan verse counts used for this project's Hafs reference text.
# Keep this tied to the exact approved Quran text edition in production.
SURAH_AYAH_COUNTS = (
    7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99,
    128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60,
    34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35,
    38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11,
    11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40,
    46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8,
    8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
)

@dataclass(frozen=True)
class AnnotationIssue:
    path: str
    message: str

def _nonempty(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _finite_number(value: Any) -> bool:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        return isfinite(value)
    except (OverflowError, TypeError, ValueError):
        return False

def validate_annotation(record: Mapping[str, Any]) -> list[AnnotationIssue]:
    """Validate structure only; never determines Quranic or phonetic correctness."""
    if not isinstance(record, Mapping):
        return [AnnotationIssue("$", "record must be an object")]
    issues = []
    required = {"annotation_id", "sample_id", "asset_id", "speaker_id", "qiraah", "surah_number", "ayah_number", "segment", "expected", "observed", "error_type", "reviewers", "adjudication_status"}
    for key in sorted(required - set(record)):
        issues.append(AnnotationIssue(key, "required field is missing"))
    if issues:
        return issues
    for key in ("annotation_id", "sample_id", "asset_id", "speaker_id"):
        if not isinstance(record[key], str) or not OPAQUE_ID_RE.fullmatch(record[key]):
            issues.append(AnnotationIssue(key, "must be an opaque pseudonymous ID without contact details or paths"))
    if not isinstance(record["qiraah"], str) or record["qiraah"] != "Hafs_an_Asim":
        issues.append(AnnotationIssue("qiraah", "must be explicitly verified Hafs_an_Asim"))
    value = record["surah_number"]
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= 114:
        issues.append(AnnotationIssue("surah_number", "must be an integer between 1 and 114"))
    value = record["ayah_number"]
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= (SURAH_AYAH_COUNTS[record["surah_number"] - 1] if isinstance(record["surah_number"], int) and not isinstance(record["surah_number"], bool) and 1 <= record["surah_number"] <= 114 else 0):
        issues.append(AnnotationIssue("ayah_number", "must be within the verse count for the selected Surah in the configured Kufan reference"))
    segment = record["segment"]
    if not isinstance(segment, Mapping):
        issues.append(AnnotationIssue("segment", "must be an object"))
    else:
        start, end = segment.get("start_seconds"), segment.get("end_seconds")
        if not _finite_number(start) or not _finite_number(end):
            issues.append(AnnotationIssue("segment", "timestamps must be finite numbers"))
        elif start < 0 or end <= start:
            issues.append(AnnotationIssue("segment", "requires 0 <= start_seconds < end_seconds"))
        if segment.get("unit") != "seconds":
            issues.append(AnnotationIssue("segment.unit", "must explicitly be seconds"))
    for name in ("expected", "observed"):
        obj = record[name]
        if not isinstance(obj, Mapping):
            issues.append(AnnotationIssue(name, "must be an object"))
            continue
        if not _nonempty(obj.get("text")):
            issues.append(AnnotationIssue(name + ".text", "must be non-empty"))
        seq = obj.get("phoneme_sequence")
        if not isinstance(seq, list) or any(not _nonempty(x) for x in seq):
            issues.append(AnnotationIssue(name + ".phoneme_sequence", "must be a list of non-empty strings; use [] when unavailable"))
    if not isinstance(record["error_type"], str) or record["error_type"] not in ERROR_TYPES:
        issues.append(AnnotationIssue("error_type", "unknown error type"))
    reviewers = record["reviewers"]
    if not isinstance(reviewers, list) or len(reviewers) < 2:
        issues.append(AnnotationIssue("reviewers", "at least two independent reviewers are required"))
    else:
        seen = set()
        for i, reviewer in enumerate(reviewers):
            path = f"reviewers[{i}]"
            if not isinstance(reviewer, Mapping):
                issues.append(AnnotationIssue(path, "must be an object"))
                continue
            rid, role, outcome = reviewer.get("reviewer_id"), reviewer.get("role"), reviewer.get("outcome")
            if not isinstance(rid, str) or not OPAQUE_ID_RE.fullmatch(rid):
                issues.append(AnnotationIssue(path + ".reviewer_id", "required opaque pseudonymous ID"))
            elif rid in seen:
                issues.append(AnnotationIssue(path + ".reviewer_id", "reviewers must be independent"))
            else:
                seen.add(rid)
            if not isinstance(role, str) or role not in REVIEWER_ROLES:
                issues.append(AnnotationIssue(path + ".role", "unrecognised reviewer role"))
            if isinstance(role, str) and role in REVIEWER_ROLES and (
                reviewer.get("qualification_verified") is not True
                or not isinstance(reviewer.get("qualification_evidence_ref"), str)
                or not PRIVATE_REF_RE.fullmatch(reviewer.get("qualification_evidence_ref", ""))
            ):
                issues.append(AnnotationIssue(path + ".qualification", "reviewer qualification must have a verified private evidence reference"))
            if not isinstance(outcome, str) or outcome not in REVIEW_OUTCOMES:
                issues.append(AnnotationIssue(path + ".outcome", "invalid review outcome"))
    status = record["adjudication_status"]
    if not isinstance(status, str) or status not in {"pending", "agreed", "adjudicated"}:
        issues.append(AnnotationIssue("adjudication_status", "invalid status"))
    if isinstance(reviewers, list) and len(reviewers) >= 2:
        qualified_teachers = [
            r for r in reviewers
            if isinstance(r, Mapping) and r.get("role") == "qualified_hafs_teacher"
        ]
        if len(qualified_teachers) < 2:
            issues.append(AnnotationIssue("reviewers", "gold labels require at least two qualified Hafs teachers; a phonetician may assist but cannot replace them"))
    if status == "agreed" and isinstance(reviewers, list) and len(reviewers) >= 2:
        outcomes = [r.get("outcome") for r in reviewers if isinstance(r, Mapping)]
        if len(outcomes) != len(reviewers) or any(x != "agree" for x in outcomes):
            issues.append(AnnotationIssue("adjudication_status", "agreed requires every reviewer to agree"))
    if status == "adjudicated":
        if isinstance(reviewers, list) and not any(
            isinstance(r, Mapping) and isinstance(r.get("outcome"), str) and r.get("outcome") in {"disagree", "needs_adjudication"}
            for r in reviewers
        ):
            issues.append(AnnotationIssue("reviewers", "adjudication requires an original disagreement or needs_adjudication outcome"))
        adj = record.get("adjudication")
        if not isinstance(adj, Mapping) or not isinstance(adj.get("reviewer_id"), str) or not OPAQUE_ID_RE.fullmatch(adj.get("reviewer_id", "")) or not _nonempty(adj.get("rationale")):
            issues.append(AnnotationIssue("adjudication", "adjudication requires reviewer_id and rationale"))
        else:
            if adj.get("role") != "qualified_hafs_teacher":
                issues.append(AnnotationIssue("adjudication.role", "adjudicator must be a qualified Hafs teacher"))
            if (adj.get("qualification_verified") is not True
                    or not isinstance(adj.get("qualification_evidence_ref"), str)
                    or not PRIVATE_REF_RE.fullmatch(adj.get("qualification_evidence_ref", ""))):
                issues.append(AnnotationIssue("adjudication.qualification", "adjudicator qualification must have a verified private evidence reference"))
            if isinstance(reviewers, list) and any(isinstance(r, Mapping) and r.get("reviewer_id") == adj.get("reviewer_id") for r in reviewers):
                issues.append(AnnotationIssue("adjudication.reviewer_id", "adjudicator must be independent of the original reviewers"))
    if isinstance(record["error_type"], str) and record["error_type"] in {"uncertain", "not_assessable"} and status == "agreed":
        issues.append(AnnotationIssue("adjudication_status", "uncertain labels cannot be promoted as agreed error labels"))
    return issues

def is_gold_label_eligible(record: Mapping[str, Any]) -> bool:
    """Fail-closed eligibility gate; qualification and correctness need human audit."""
    if validate_annotation(record) or record["adjudication_status"] not in {"agreed", "adjudicated"}:
        return False
    if not isinstance(record["error_type"], str) or record["error_type"] in {"uncertain", "not_assessable"}:
        return False
    if record["adjudication_status"] == "adjudicated":
        return True
    return all(r["outcome"] == "agree" for r in record["reviewers"])
