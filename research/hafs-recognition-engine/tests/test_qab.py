from copy import deepcopy

from hre.qab import qab_annotations_are_reusable, qab_audio_processing_allowed, validate_qab_record, validate_word_id


def record():
    return {
        "id": "fixture-recitation",
        "riwayah": "hafs_an_asim",
        "duration_s": 10.0,
        "truth": {
            "words": [
                {"word": "1:1:1", "start_s": 0.2, "end_s": 0.7},
                {"word": "1:1:2", "start_s": 0.7, "end_s": 1.2},
                {"word": "1:1:1", "start_s": 1.5, "end_s": 2.0},
            ],
            "non_quran": [{"start_s": 2.2, "end_s": 3.0}],
        },
        "segments": [
            {"start_s": 0.2, "end_s": 1.2, "first_word": "1:1:1", "last_word": "1:1:2"},
            {"start_s": 1.5, "end_s": 2.0, "first_word": "1:1:1", "last_word": "1:1:1"},
        ],
    }


def test_valid_repeats_and_word_timing_are_accepted():
    assert validate_qab_record(record()) == []


def test_annotation_license_never_implies_audio_permission():
    r = record()
    assert qab_annotations_are_reusable(r, attribution_recorded=True)
    assert not qab_audio_processing_allowed(separate_audio_permission_verified=False)
    assert qab_audio_processing_allowed(separate_audio_permission_verified=True)


def test_missing_attribution_fails_closed():
    assert not qab_annotations_are_reusable(record(), attribution_recorded=False)


def test_wrong_riwayah_is_rejected():
    r = record(); r["riwayah"] = "warsh"
    assert validate_qab_record(r)


def test_timestamp_outside_recording_is_rejected():
    r = record(); r["truth"]["words"][0]["end_s"] = 11
    assert validate_qab_record(r)


def test_non_monotonic_word_start_is_rejected():
    r = record(); r["truth"]["words"][1]["start_s"] = 0.1
    assert validate_qab_record(r)


def test_invalid_word_id_is_rejected():
    r = record(); r["truth"]["words"][0]["word"] = "999:0:0"
    assert validate_qab_record(r)


def test_non_finite_and_boolean_times_are_rejected():
    r = record(); r["truth"]["words"][0]["start_s"] = float("nan")
    assert validate_qab_record(r)
    r = record(); r["truth"]["words"][0]["start_s"] = True
    assert validate_qab_record(r)


def test_bad_segment_bounds_are_rejected():
    r = record(); r["segments"][0]["end_s"] = r["segments"][0]["start_s"]
    assert validate_qab_record(r)


def test_validator_does_not_mutate_input():
    r = record(); before = deepcopy(r)
    validate_qab_record(r)
    assert r == before


def test_word_id_shapes():
    assert validate_word_id("114:6:4")
    assert validate_word_id("Basmala:1")
    assert validate_word_id("Isti'adha:2")
    assert not validate_word_id("1:0:2")
    assert not validate_word_id("1:2:0")
    assert not validate_word_id("115:1:1")
    assert not validate_word_id("Basmala:0")

def test_segments_must_be_time_ordered():
    r=record()
    r["segments"][1]["start_s"]=0.0
    assert validate_qab_record(r)

def test_segment_overlap_must_not_exceed_half_second():
    r=record()
    r["segments"][1]["start_s"]=0.5
    r["segments"][1]["end_s"]=1.8
    assert validate_qab_record(r)
