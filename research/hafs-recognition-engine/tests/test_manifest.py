import json
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker


ROOT = Path(__file__).parents[1]
SCHEMA = json.loads((ROOT / "data" / "manifest.schema.json").read_text(encoding="utf-8"))
EXAMPLE = json.loads((ROOT / "data" / "manifest.example.json").read_text(encoding="utf-8"))


def test_example_manifest_matches_schema():
    validator = Draft202012Validator(SCHEMA, format_checker=FormatChecker())
    errors = sorted(validator.iter_errors(EXAMPLE), key=lambda error: list(error.path))
    assert not errors, "\n".join(error.message for error in errors)


def test_manifest_schema_rejects_real_name_in_speaker_id():
    invalid = dict(EXAMPLE)
    invalid["speaker_id"] = "John Smith"
    validator = Draft202012Validator(SCHEMA, format_checker=FormatChecker())
    assert list(validator.iter_errors(invalid))
