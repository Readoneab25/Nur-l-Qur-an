"""Fail-closed provenance, rights and consent checks for private audio intake.

This module never grants rights. It only checks that human-verified evidence
has been recorded before an asset is considered eligible for a stated purpose.
"""
from __future__ import annotations

from dataclasses import dataclass
import hashlib
import os
from pathlib import Path
import re
from typing import Any, Mapping

PURPOSES = {
    "internal_research",
    "engine_validation",
    "product_development",
    "commercial_product",
    "redistribution",
}
SHA256_RE = re.compile(r"^[a-f0-9]{64}$")
OPAQUE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
PRIVATE_REF_RE = re.compile(r"^private:[A-Za-z0-9_-]{1,128}$")


@dataclass(frozen=True)
class ProvenanceIssue:
    path: str
    message: str


def validate_asset_record(record: Mapping[str, Any]) -> list[ProvenanceIssue]:
    if not isinstance(record, Mapping):
        return [ProvenanceIssue("$", "record must be an object")]
    issues: list[ProvenanceIssue] = []
    allowed_top = {"asset_id", "speaker_id", "source_id", "audio_sha256", "qiraah", "rights", "consent"}
    for extra in sorted(set(record) - allowed_top):
        issues.append(ProvenanceIssue(str(extra), "unexpected field; do not store names, contact details, local paths or raw audio metadata here"))
    for key in ("asset_id", "speaker_id", "source_id", "audio_sha256", "qiraah", "rights", "consent"):
        if key not in record:
            issues.append(ProvenanceIssue(key, "required field is missing"))
    if issues:
        return issues

    for key in ("asset_id", "speaker_id", "source_id"):
        if not isinstance(record[key], str) or not OPAQUE_ID_RE.fullmatch(record[key]):
            issues.append(ProvenanceIssue(key, "must be a pseudonymous ID using only letters, numbers, underscore or hyphen"))
    digest = record["audio_sha256"]
    if not isinstance(digest, str) or not SHA256_RE.fullmatch(digest):
        issues.append(ProvenanceIssue("audio_sha256", "must be a lowercase SHA-256 hex digest"))
    qiraah = record["qiraah"]
    if not isinstance(qiraah, Mapping):
        issues.append(ProvenanceIssue("qiraah", "must be an object"))
    else:
        if set(qiraah) - {"name", "verified", "evidence_ref"}:
            issues.append(ProvenanceIssue("qiraah", "contains unexpected fields"))
        if qiraah.get("name") != "Hafs_an_Asim" or qiraah.get("verified") is not True:
            issues.append(ProvenanceIssue("qiraah", "Hafs_an_Asim must be explicitly human-verified"))
        if not isinstance(qiraah.get("evidence_ref"), str) or not PRIVATE_REF_RE.fullmatch(qiraah["evidence_ref"]):
            issues.append(ProvenanceIssue("qiraah.evidence_ref", "must be an opaque private evidence reference"))

    rights = record["rights"]
    if not isinstance(rights, Mapping):
        issues.append(ProvenanceIssue("rights", "must be an object"))
    else:
        if set(rights) - {"status", "license_or_permission", "rights_holder_id", "evidence_ref", "allowed_uses"}:
            issues.append(ProvenanceIssue("rights", "contains unexpected fields"))
        for key in ("status", "license_or_permission", "rights_holder_id", "evidence_ref", "allowed_uses"):
            if key not in rights:
                issues.append(ProvenanceIssue("rights." + key, "required field is missing"))
        if not isinstance(rights.get("status"), str) or rights.get("status") not in {"verified", "pending", "denied"}:
            issues.append(ProvenanceIssue("rights.status", "invalid rights status"))
        if not isinstance(rights.get("license_or_permission"), str) or not rights["license_or_permission"].strip():
            issues.append(ProvenanceIssue("rights.license_or_permission", "must be a non-empty string"))
        if not isinstance(rights.get("rights_holder_id"), str) or not OPAQUE_ID_RE.fullmatch(rights["rights_holder_id"]):
            issues.append(ProvenanceIssue("rights.rights_holder_id", "must be a pseudonymous rights-holder ID"))
        if not isinstance(rights.get("evidence_ref"), str) or not PRIVATE_REF_RE.fullmatch(rights["evidence_ref"]):
            issues.append(ProvenanceIssue("rights.evidence_ref", "must be an opaque private evidence reference"))
        allowed = rights.get("allowed_uses")
        if not isinstance(allowed, list) or any(not isinstance(x, str) or x not in PURPOSES for x in allowed):
            issues.append(ProvenanceIssue("rights.allowed_uses", "must be a list of recognised permitted purposes"))

    consent = record["consent"]
    if not isinstance(consent, Mapping):
        issues.append(ProvenanceIssue("consent", "must be an object"))
    else:
        if set(consent) - {"status", "participant_age_category", "guardian_consent_verified", "evidence_ref", "allowed_uses"}:
            issues.append(ProvenanceIssue("consent", "contains unexpected fields"))
        for key in ("status", "participant_age_category", "evidence_ref", "allowed_uses"):
            if key not in consent:
                issues.append(ProvenanceIssue("consent." + key, "required field is missing"))
        if not isinstance(consent.get("status"), str) or consent.get("status") not in {"verified", "pending", "withdrawn"}:
            issues.append(ProvenanceIssue("consent.status", "invalid consent status"))
        if not isinstance(consent.get("participant_age_category"), str) or consent.get("participant_age_category") not in {"adult", "minor", "unknown"}:
            issues.append(ProvenanceIssue("consent.participant_age_category", "must be adult, minor or unknown"))
        if not isinstance(consent.get("evidence_ref"), str) or not PRIVATE_REF_RE.fullmatch(consent["evidence_ref"]):
            issues.append(ProvenanceIssue("consent.evidence_ref", "must be an opaque private evidence reference"))
        allowed = consent.get("allowed_uses")
        if not isinstance(allowed, list) or any(not isinstance(x, str) or x not in PURPOSES for x in allowed):
            issues.append(ProvenanceIssue("consent.allowed_uses", "must be a list of recognised permitted purposes"))
        if consent.get("participant_age_category") == "minor" and consent.get("guardian_consent_verified") is not True:
            issues.append(ProvenanceIssue("consent.guardian_consent_verified", "verified guardian consent is required for a minor participant"))
        if consent.get("participant_age_category") == "unknown":
            issues.append(ProvenanceIssue("consent.participant_age_category", "unknown participant age is not eligible; resolve before processing"))

    return issues


def asset_eligible_for(record: Mapping[str, Any], purpose: str) -> bool:
    """Return true only when provenance, rights and consent all explicitly permit purpose."""
    if not isinstance(purpose, str) or purpose not in PURPOSES or validate_asset_record(record):
        return False
    rights, consent = record["rights"], record["consent"]
    return (
        rights["status"] == "verified"
        and purpose in rights["allowed_uses"]
        and consent["status"] == "verified"
        and purpose in consent["allowed_uses"]
        and record["qiraah"]["verified"] is True
        and record["qiraah"]["name"] == "Hafs_an_Asim"
    )



def sha256_file(path: str | Path, *, max_file_bytes: int = 64 * 1024 * 1024) -> str:
    """Hash a private audio file with a size cap and mutation check.

    The path is used transiently and is never written into the public manifest.
    """
    if (not isinstance(max_file_bytes, int)
            or isinstance(max_file_bytes, bool) or max_file_bytes <= 0):
        raise ValueError("max_file_bytes must be a positive integer.")
    file_path = Path(path)
    if not file_path.is_file():
        raise FileNotFoundError(file_path)
    digest = hashlib.sha256()
    total = 0
    with file_path.open("rb") as handle:
        initial_stat = os.fstat(handle.fileno())
        initial_size = initial_stat.st_size
        if initial_size > max_file_bytes:
            raise ValueError("Audio file exceeds the configured hashing size limit.")
        while True:
            chunk = handle.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > max_file_bytes:
                raise ValueError("Audio file grew beyond the configured hashing size limit.")
            digest.update(chunk)
        final_stat = os.fstat(handle.fileno())
    if (total != initial_size or final_stat.st_size != initial_size
            or final_stat.st_mtime_ns != initial_stat.st_mtime_ns
            or final_stat.st_ctime_ns != initial_stat.st_ctime_ns
            or final_stat.st_ino != initial_stat.st_ino):
        raise ValueError("Audio file changed while its digest was being calculated.")
    return digest.hexdigest()


def audio_file_matches_record(
    record: Mapping[str, Any],
    path: str | Path,
    *,
    max_file_bytes: int = 64 * 1024 * 1024,
) -> bool:
    """Check that private audio bytes still match the approved manifest digest."""
    if validate_asset_record(record):
        return False
    try:
        return sha256_file(path, max_file_bytes=max_file_bytes) == record["audio_sha256"]
    except (OSError, ValueError, TypeError):
        return False
