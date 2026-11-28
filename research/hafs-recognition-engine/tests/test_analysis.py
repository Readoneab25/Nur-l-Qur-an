import numpy as np

from hre.analysis import compare_audio, comparison_to_dict


def test_comparison_is_explicitly_experimental_and_not_a_verdict():
    sample_rate = 16000
    time = np.arange(sample_rate // 3) / sample_rate
    signal = (0.2 * np.sin(2 * np.pi * 180 * time)).astype(np.float32)

    result = compare_audio(signal, signal.copy(), sample_rate)
    payload = comparison_to_dict(result)

    assert result.status == "EXPERIMENTAL_ONLY"
    assert result.normalized_cost == 0.0
    assert "cannot identify Arabic words or letters" in result.interpretation
    assert "pronunciation correction" in payload["interpretation"]
