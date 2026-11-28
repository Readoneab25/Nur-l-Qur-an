import pytest

from hre.aqqd import hafs_reference_gate, inventory_filenames, parse_aqqd_filename


def test_parses_documented_filename_and_preserves_uncertainty():
    item = parse_aqqd_filename("R023_S5_Surah_036_Aya40_C2.wav")
    assert item.reciter_id == "R023"
    assert item.qiraat_code == "S5"
    assert item.surah_number == 36
    assert item.ayah_number == 40
    assert item.clip_number == 2
    assert item.asim_category_candidate is True
    assert item.narration_status == "unverified"


def test_non_asim_category_is_not_hafs_candidate():
    item = parse_aqqd_filename("R012_S3_Surah_005_Aya16_C2.wav")
    assert item.asim_category_candidate is False
    assert not hafs_reference_gate(
        item,
        verified_riwayah="Hafs_an_Asim",
        rights_reviewed=True,
        teacher_reviewed=True,
    )


@pytest.mark.parametrize(
    "kwargs",
    [
        {"verified_riwayah": None, "rights_reviewed": True, "teacher_reviewed": True},
        {"verified_riwayah": "Asim_al_Kufi", "rights_reviewed": True, "teacher_reviewed": True},
        {"verified_riwayah": "Hafs_an_Asim", "rights_reviewed": False, "teacher_reviewed": True},
        {"verified_riwayah": "Hafs_an_Asim", "rights_reviewed": True, "teacher_reviewed": False},
    ],
)
def test_hafs_gate_fails_closed(kwargs):
    item = parse_aqqd_filename("R023_S5_Surah_036_Aya40_C2.wav")
    assert not hafs_reference_gate(item, **kwargs)


def test_hafs_gate_requires_all_three_independent_checks():
    item = parse_aqqd_filename("R023_S5_Surah_036_Aya40_C2.wav")
    assert hafs_reference_gate(
        item,
        verified_riwayah="Hafs_an_Asim",
        rights_reviewed=True,
        teacher_reviewed=True,
    )


@pytest.mark.parametrize(
    "filename",
    [
        "../R023_S5_Surah_036_Aya40_C2.wav",
        "R023_S5_Surah_000_Aya40_C2.wav",
        "R023_S5_Surah_115_Aya40_C2.wav",
        "R023_S5_Surah_036_Aya0_C2.wav",
        "not-an-aqqd-file.wav",
    ],
)
def test_rejects_invalid_or_path_like_names(filename):
    with pytest.raises(ValueError):
        parse_aqqd_filename(filename)


def test_inventory_is_sorted_and_deterministic():
    items = inventory_filenames([
        "R024_S5_Surah_036_Aya40_C1.wav",
        "R023_S5_Surah_036_Aya40_C2.wav",
    ])
    assert [item.filename for item in items] == [
        "R023_S5_Surah_036_Aya40_C2.wav",
        "R024_S5_Surah_036_Aya40_C1.wav",
    ]
