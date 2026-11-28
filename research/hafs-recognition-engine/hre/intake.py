"""Combined gate for annotation quality and per-asset lawful-use eligibility."""
from __future__ import annotations

from typing import Any, Mapping

from .annotation import is_gold_label_eligible
from .provenance import asset_eligible_for, audio_file_matches_record


def annotation_asset_eligible(
    annotation: Mapping[str, Any],
    asset_record: Mapping[str, Any],
    *,
    purpose: str,
) -> bool:
    """Require both a gold annotation and matching, permissioned audio asset.

    This prevents a structurally valid teacher label from being used when the
    underlying recording lacks verified Hafs attribution, rights or consent.
    """
    if not isinstance(annotation, Mapping) or not isinstance(asset_record, Mapping):
        return False
    if not is_gold_label_eligible(annotation):
        return False
    if not asset_eligible_for(asset_record, purpose):
        return False
    return (
        annotation.get("asset_id") == asset_record.get("asset_id")
        and annotation.get("speaker_id") == asset_record.get("speaker_id")
        and annotation.get("qiraah") == "Hafs_an_Asim"
        and asset_record.get("qiraah", {}).get("name") == "Hafs_an_Asim"
    )



def annotation_audio_asset_eligible(
    annotation: Mapping[str, Any],
    asset_record: Mapping[str, Any],
    audio_path: str,
    *,
    purpose: str,
) -> bool:
    """Require annotation, legal-use metadata, and matching private audio bytes."""
    return (
        annotation_asset_eligible(annotation, asset_record, purpose=purpose)
        and audio_file_matches_record(asset_record, audio_path)
    )
