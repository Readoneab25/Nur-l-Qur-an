from copy import deepcopy
from hre.annotation import is_gold_label_eligible, validate_annotation

def sample():
    return {
        "annotation_id":"ann_0001","sample_id":"sample_001","asset_id":"asset_001","speaker_id":"speaker_001",
        "qiraah":"Hafs_an_Asim","surah_number":1,"ayah_number":2,
        "segment":{"start_seconds":1.2,"end_seconds":1.8,"unit":"seconds"},
        "expected":{"text":"expected text","phoneme_sequence":["p1"]},
        "observed":{"text":"observed text","phoneme_sequence":["p2"]},
        "error_type":"substitution",
        "reviewers":[
            {"reviewer_id":"teacher_01","role":"qualified_hafs_teacher","qualification_verified":True,"qualification_evidence_ref":"private:qualification-01","outcome":"agree"},
            {"reviewer_id":"teacher_02","role":"qualified_hafs_teacher","qualification_verified":True,"qualification_evidence_ref":"private:qualification-02","outcome":"agree"}],
        "adjudication_status":"agreed"}

def test_two_independent_reviews_are_required_for_gold():
    assert is_gold_label_eligible(sample())
    r=sample(); r["reviewers"]=r["reviewers"][:1]
    assert not is_gold_label_eligible(r)

def test_duplicate_reviewers_rejected():
    r=sample(); r["reviewers"][1]["reviewer_id"]="teacher_01"
    assert any("independent" in x.message for x in validate_annotation(r))

def test_asim_category_alone_is_not_hafs():
    r=sample(); r["qiraah"]="Asim_al_Kufi"
    assert not is_gold_label_eligible(r)

def test_invalid_timestamp_rejected():
    r=sample(); r["segment"]["end_seconds"]=1.0
    assert not is_gold_label_eligible(r)

def test_disagreement_requires_adjudication():
    r=sample(); r["reviewers"][1]["outcome"]="disagree"; r["adjudication_status"]="pending"
    assert not is_gold_label_eligible(r)
    r["adjudication_status"]="adjudicated"
    r["adjudication"]={"reviewer_id":"senior_01","role":"qualified_hafs_teacher","qualification_verified":True,"qualification_evidence_ref":"private:qualification-senior","rationale":"Reviewed disputed segment."}
    assert is_gold_label_eligible(r)

def test_uncertain_labels_never_become_gold():
    for label in ("uncertain","not_assessable"):
        r=sample(); r["error_type"]=label; r["adjudication_status"]="pending"
        assert not is_gold_label_eligible(r)

def test_boolean_is_not_valid_ayah_number():
    r=sample(); r["ayah_number"]=True
    assert not is_gold_label_eligible(r)

def test_validation_does_not_mutate_record():
    r=sample(); before=deepcopy(r); validate_annotation(r)
    assert r==before

def test_ayah_number_uses_surah_specific_verse_count():
    r=sample(); r["surah_number"]=1; r["ayah_number"]=8
    assert not is_gold_label_eligible(r)
    r=sample(); r["surah_number"]=2; r["ayah_number"]=286
    assert is_gold_label_eligible(r)

def test_adjudicator_must_be_independent():
    r=sample()
    r["reviewers"][1]["outcome"]="disagree"
    r["adjudication_status"]="adjudicated"
    r["adjudication"]={"reviewer_id":"teacher_01","role":"qualified_hafs_teacher","qualification_verified":True,"qualification_evidence_ref":"private:qualification-senior","rationale":"Reviewed disagreement."}
    assert not is_gold_label_eligible(r)

def test_phonetician_cannot_replace_two_hafs_teachers():
    r=sample()
    r["reviewers"][1]["role"]="arabic_phonetician"
    assert not is_gold_label_eligible(r)

def test_adjudication_requires_a_real_disagreement():
    r=sample()
    r["adjudication_status"]="adjudicated"
    r["adjudication"]={"reviewer_id":"senior_01","role":"qualified_hafs_teacher","qualification_verified":True,"qualification_evidence_ref":"private:qualification-senior","rationale":"Reviewed."}
    assert not is_gold_label_eligible(r)

def test_unhashable_error_type_is_rejected_without_crashing():
    r=sample(); r["error_type"]={"unexpected":"object"}
    assert not is_gold_label_eligible(r)

def test_missing_qualification_evidence_blocks_gold_label():
    r=sample()
    del r["reviewers"][0]["qualification_evidence_ref"]
    assert not is_gold_label_eligible(r)

def test_asset_id_is_required_for_traceability():
    r=sample()
    del r["asset_id"]
    assert not is_gold_label_eligible(r)

def test_unhashable_reviewer_role_and_outcome_fail_without_crashing():
    r=sample(); r["reviewers"][0]["role"]={"qualified_hafs_teacher":True}
    assert not is_gold_label_eligible(r)
    r=sample(); r["reviewers"][0]["outcome"]={"agree":True}
    assert not is_gold_label_eligible(r)

def test_personal_names_and_contact_like_reviewer_ids_are_rejected():
    r=sample(); r["speaker_id"]="Jane Doe"
    assert not is_gold_label_eligible(r)
    r=sample(); r["reviewers"][0]["reviewer_id"]="teacher@example.com"
    assert not is_gold_label_eligible(r)

def test_configured_hafs_verse_count_table_covers_all_surahs():
    from hre.annotation import SURAH_AYAH_COUNTS
    assert len(SURAH_AYAH_COUNTS) == 114
    assert SURAH_AYAH_COUNTS[0] == 7
    assert SURAH_AYAH_COUNTS[-1] == 6
