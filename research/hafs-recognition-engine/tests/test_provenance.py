from copy import deepcopy
import hashlib
import pytest
import hashlib

from hre.provenance import asset_eligible_for, audio_file_matches_record, sha256_file, validate_asset_record


def sample():
    return {
        "asset_id": "asset_001",
        "speaker_id": "speaker_001",
        "source_id": "source_permissioned_pilot",
        "audio_sha256": "a" * 64,
        "qiraah": {"name": "Hafs_an_Asim", "verified": True, "evidence_ref": "private:riwayah-check-001"},
        "rights": {
            "status": "verified",
            "license_or_permission": "written research and product permission",
            "rights_holder_id": "rights_holder_001",
            "evidence_ref": "private:rights-contract-001",
            "allowed_uses": ["internal_research", "engine_validation"],
        },
        "consent": {
            "status": "verified",
            "participant_age_category": "adult",
            "evidence_ref": "private:consent-001",
            "allowed_uses": ["internal_research", "engine_validation"],
        },
    }


def test_verified_rights_consent_and_riwayah_allow_explicit_purpose():
    assert validate_asset_record(sample()) == []
    assert asset_eligible_for(sample(), "engine_validation")
    assert not asset_eligible_for(sample(), "commercial_product")


def test_public_availability_does_not_replace_rights_permission():
    r = sample(); r["rights"]["status"] = "pending"
    assert not asset_eligible_for(r, "engine_validation")


def test_consent_must_independently_allow_the_purpose():
    r = sample(); r["consent"]["allowed_uses"] = ["internal_research"]
    assert not asset_eligible_for(r, "engine_validation")


def test_minor_requires_verified_guardian_consent():
    r = sample(); r["consent"]["participant_age_category"] = "minor"
    assert not asset_eligible_for(r, "internal_research")
    r["consent"]["guardian_consent_verified"] = True
    assert asset_eligible_for(r, "internal_research")


def test_unknown_age_fails_closed():
    r = sample(); r["consent"]["participant_age_category"] = "unknown"
    assert not asset_eligible_for(r, "internal_research")


def test_unverified_hafs_fails_closed():
    r = sample(); r["qiraah"]["verified"] = False
    assert not asset_eligible_for(r, "internal_research")


def test_withdrawn_consent_blocks_use():
    r = sample(); r["consent"]["status"] = "withdrawn"
    assert not asset_eligible_for(r, "internal_research")


def test_invalid_hash_is_rejected():
    r = sample(); r["audio_sha256"] = "not-a-hash"
    assert validate_asset_record(r)


def test_malformed_nested_values_do_not_crash():
    r = sample(); r["rights"]["allowed_uses"] = {"engine_validation": True}
    assert validate_asset_record(r)


def test_validation_does_not_mutate_record():
    r = sample(); before = deepcopy(r)
    validate_asset_record(r)
    assert r == before

def test_unhashable_status_and_age_values_fail_without_crashing():
    r=sample(); r["rights"]["status"]={"verified": True}
    assert validate_asset_record(r)
    r=sample(); r["consent"]["participant_age_category"]={"adult": True}
    assert validate_asset_record(r)

def test_non_string_purpose_fails_closed():
    assert not asset_eligible_for(sample(), {"engine_validation": True})

def test_unrecognised_rights_purpose_fails_validation():
    r=sample(); r["rights"]["allowed_uses"]=["internal_research", {"commercial_product": True}]
    assert validate_asset_record(r)

def test_personal_names_and_contact_like_ids_are_rejected():
    r=sample(); r["speaker_id"]="Jane Doe"
    assert validate_asset_record(r)
    r=sample(); r["asset_id"]="name@example.com"
    assert validate_asset_record(r)

def test_audio_file_digest_matches_approved_manifest(tmp_path):
    path = tmp_path / "private-audio.wav"
    payload = b"fictional audio bytes"
    path.write_bytes(payload)
    record = sample()
    record["audio_sha256"] = hashlib.sha256(payload).hexdigest()
    assert sha256_file(path) == record["audio_sha256"]
    assert audio_file_matches_record(record, path)


def test_audio_file_digest_mismatch_and_size_limit_fail_closed(tmp_path):
    path = tmp_path / "private-audio.wav"
    path.write_bytes(b"changed audio bytes")
    assert not audio_file_matches_record(sample(), path)
    with pytest.raises(ValueError, match="size limit"):
        sha256_file(path, max_file_bytes=2)


def test_audio_file_digest_rejects_missing_file(tmp_path):
    assert not audio_file_matches_record(sample(), tmp_path / "missing.wav")
