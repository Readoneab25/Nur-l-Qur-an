"""Transparent evaluation metrics for teacher-reviewed binary decisions.

This module evaluates already-produced labels. It does not create predictions,
infer pronunciation, or convert acoustic distances into error decisions.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Iterable


@dataclass(frozen=True)
class EvaluationSummary:
    total_items: int
    evaluable_items: int
    excluded_uncertain_truth: int
    true_correct: int
    true_error: int
    true_positive_errors: int
    false_corrections: int
    missed_errors: int
    abstained_on_correct: int
    abstained_on_error: int
    false_correction_rate: float | None
    missed_error_rate: float | None
    error_precision: float | None
    error_recall: float | None
    coverage: float | None


def evaluate_decisions(
    truth: Iterable[str], predictions: Iterable[str]
) -> EvaluationSummary:
    """Evaluate 'correct'/'error'/'abstain' predictions against reviewed truth.

    Truth values: 'correct', 'error', or 'uncertain'. Uncertain truth is
    excluded from binary rates and counted separately. Predictions must be
    'correct', 'error', or 'abstain'. Abstentions are reported separately.
    For conservative recall, an abstention on a real error counts as not
    detected, while the separate abstention count preserves that distinction.
    """
    actual = list(truth)
    predicted = list(predictions)
    if len(actual) != len(predicted):
        raise ValueError("truth and predictions must have equal lengths.")
    allowed_truth = {"correct", "error", "uncertain"}
    allowed_predictions = {"correct", "error", "abstain"}
    if any(not isinstance(item, str) or item not in allowed_truth for item in actual):
        raise ValueError("truth labels must be correct, error, or uncertain.")
    if any(not isinstance(item, str) or item not in allowed_predictions for item in predicted):
        raise ValueError("predictions must be correct, error, or abstain.")

    counts = {
        "true_correct": 0,
        "true_error": 0,
        "true_positive_errors": 0,
        "false_corrections": 0,
        "missed_errors": 0,
        "abstained_on_correct": 0,
        "abstained_on_error": 0,
    }
    excluded = 0
    for gold, guess in zip(actual, predicted):
        if gold == "uncertain":
            excluded += 1
            continue
        if gold == "correct":
            counts["true_correct"] += 1
            if guess == "error":
                counts["false_corrections"] += 1
            elif guess == "abstain":
                counts["abstained_on_correct"] += 1
        else:
            counts["true_error"] += 1
            if guess == "error":
                counts["true_positive_errors"] += 1
            elif guess == "correct":
                counts["missed_errors"] += 1
            else:
                counts["abstained_on_error"] += 1

    evaluable = counts["true_correct"] + counts["true_error"]
    issued = evaluable - counts["abstained_on_correct"] - counts["abstained_on_error"]

    def ratio(numerator: int, denominator: int) -> float | None:
        return float(numerator / denominator) if denominator else None

    return EvaluationSummary(
        total_items=len(actual),
        evaluable_items=evaluable,
        excluded_uncertain_truth=excluded,
        **counts,
        false_correction_rate=ratio(
            counts["false_corrections"], counts["true_correct"]
        ),
        # Abstaining on a real error is not a successful detection; count it
        # as not caught in recall/missed-error rate while reporting abstention
        # separately for transparency.
        missed_error_rate=ratio(
            counts["missed_errors"] + counts["abstained_on_error"],
            counts["true_error"],
        ),
        error_precision=ratio(
            counts["true_positive_errors"],
            counts["true_positive_errors"] + counts["false_corrections"],
        ),
        error_recall=ratio(
            counts["true_positive_errors"], counts["true_error"]
        ),
        coverage=ratio(issued, evaluable),
    )


def evaluation_to_dict(summary: EvaluationSummary) -> dict[str, int | float | None]:
    return asdict(summary)
