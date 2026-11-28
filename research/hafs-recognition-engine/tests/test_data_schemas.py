import json
from pathlib import Path

from jsonschema import Draft202012Validator, validate


DATA = Path(__file__).resolve().parents[1] / "data"


def load_json(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def test_annotation_example_matches_schema():
    schema = load_json("annotation.schema.json")
    example = load_json("annotation.example.json")
    Draft202012Validator.check_schema(schema)
    validate(instance=example, schema=schema)


def test_provenance_example_matches_schema():
    schema = load_json("provenance.schema.json")
    example = load_json("provenance.example.json")
    Draft202012Validator.check_schema(schema)
    validate(instance=example, schema=schema)


def test_schemas_reject_unexpected_personal_data_fields():
    schema = load_json("provenance.schema.json")
    example = load_json("provenance.example.json")
    example["participant_email"] = "not-a-real-address@example.invalid"
    errors = list(Draft202012Validator(schema).iter_errors(example))
    assert errors
