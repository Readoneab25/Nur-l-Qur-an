import pytest

from hre.evaluation import evaluate_decisions, evaluation_to_dict


def test_evaluation_separates_false_corrections_misses_and_abstentions():
    result = evaluate_decisions(
        ["correct", "correct", "error", "error", "error", "uncertain"],
        ["error", "abstain", "error", "correct", "abstain", "error"],
    )
    assert result.total_items == 6
    assert result.evaluable_items == 5
    assert result.excluded_uncertain_truth == 1
    assert result.false_corrections == 1
    assert result.missed_errors == 1
    assert result.true_positive_errors == 1
    assert result.abstained_on_correct == 1
    assert result.abstained_on_error == 1
    assert result.false_correction_rate == pytest.approx(0.5)
    assert result.missed_error_rate == pytest.approx(2 / 3)
    assert result.error_precision == pytest.approx(0.5)
    assert result.error_recall == pytest.approx(1 / 3)
    assert result.coverage == pytest.approx(3 / 5)
    assert evaluation_to_dict(result)["total_items"] == 6


def test_evaluation_returns_none_for_undefined_rates():
    result = evaluate_decisions(["correct", "uncertain"], ["correct", "abstain"])
    assert result.false_correction_rate == 0.0
    assert result.missed_error_rate is None
    assert result.error_precision is None
    assert result.error_recall is None


@pytest.mark.parametrize(
    "truth,predictions",
    [
        (["correct"], []),
        (["maybe"], ["correct"]),
        (["correct"], ["maybe"]),
    ],
)
def test_evaluation_rejects_invalid_labels_and_lengths(truth, predictions):
    with pytest.raises(ValueError):
        evaluate_decisions(truth, predictions)

def test_evaluation_rejects_unhashable_labels_without_crashing():
    with pytest.raises(ValueError):
        evaluate_decisions([{"correct": True}], ["correct"])
    with pytest.raises(ValueError):
        evaluate_decisions(["correct"], [{"error": True}])
