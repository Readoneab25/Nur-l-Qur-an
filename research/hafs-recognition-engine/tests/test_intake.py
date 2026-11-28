import hashlib

from hre.intake import annotation_asset_eligible, annotation_audio_asset_eligible


def asset():
    return {
        "asset_id": "asset_001",
        "speaker_id": "speaker_001",
        "source_id": "source_001",
        "audio_sha256": "a" * 64,
        "qiraah": {"name": "Hafs_an_Asim", "verified": True, "evidence_ref": "private:riwayah-001"},
        "rights": {
            "status": "verified", "license_or_permission": "written permission",
            "rights_holder_id": "rights-holder-001", "evidence_ref": "private:rights-001",
            "allowed_uses": ["engine_validation"],
        },
        "consent": {
            "status": "verified", "participant_age_category": "adult",
            "evidence_ref": "private:consent-001", "allowed_uses": ["engine_validation"],
        },
    }


def annotation():
    return {
        "annotation_id": "ann_001", "sample_id": "sample_001",
        "asset_id": "asset_001", "speaker_id": "speaker_001",
        "qiraah": "Hafs_an_Asim", "surah_number": 1, "ayah_number": 2,
        "segment": {"start_seconds": 0.1, "end_seconds": 0.5, "unit": "seconds"},
        "expected": {"text": "expected", "phoneme_sequence": ["p1"]},
        "observed": {"text": "observed", "phoneme_sequence": ["p2"]},
        "error_type": "substitution",
        "reviewers": [
            {"reviewer_id": "teacher_01", "role": "qualified_hafs_teacher",
             "qualification_verified": True, "qualification_evidence_ref": "private:qual-01", "outcome": "agree"},
            {"reviewer_id": "teacher_02", "role": "qualified_hafs_teacher",
             "qualification_verified": True, "qualification_evidence_ref": "private:qual-02", "outcome": "agree"},
        ],
        "adjudication_status": "agreed",
    }


def test_combined_gate_accepts_only_matching_reviewed_permissioned_sample():
    assert annotation_asset_eligible(annotation(), asset(), purpose="engine_validation")


def test_combined_gate_rejects_mismatched_asset_or_speaker():
    a = annotation(); a["asset_id"] = "asset_other"
    assert not annotation_asset_eligible(a, asset(), purpose="engine_validation")
    a = annotation(); a["speaker_id"] = "speaker_other"
    assert not annotation_asset_eligible(a, asset(), purpose="engine_validation")


def test_combined_gate_rejects_pending_rights_or_consent():
    source = asset(); source["rights"]["status"] = "pending"
    assert not annotation_asset_eligible(annotation(), source, purpose="engine_validation")
    source = asset(); source["consent"]["status"] = "pending"
    assert not annotation_asset_eligible(annotation(), source, purpose="engine_validation")


def test_combined_gate_rejects_non_gold_annotation():
    a = annotation(); a["reviewers"] = a["reviewers"][:1]
    assert not annotation_asset_eligible(a, asset(), purpose="engine_validation")


def test_combined_gate_rejects_purpose_not_explicitly_allowed():
    assert not annotation_asset_eligible(annotation(), asset(), purpose="commercial_product")

def test_end_to_end_gate_checks_actual_audio_digest(tmp_path):
    path = tmp_path / "audio.wav"
    payload = b"fictional audio payload"
    path.write_bytes(payload)
    a = asset()
    a["audio_sha256"] = hashlib.sha256(payload).hexdigest()
    assert annotation_audio_asset_eligible(
        annotation(), a, str(path), purpose="engine_validation"
    )
    path.write_bytes(b"tampered payload")
    assert not annotation_audio_asset_eligible(
        annotation(), a, str(path), purpose="engine_validation"
    )
