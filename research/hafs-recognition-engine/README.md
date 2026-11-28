# Hafs Recognition Engine — Acoustic Research Prototype

This directory is an isolated research workspace. It does not connect to or modify `hifz-teacher/`.

## Current scope

The first experiment is deliberately modest:

- Read a local WAV file in a Python test/runtime.
- Convert PCM samples to normalized mono floating-point audio.
- Extract deterministic MFCC-style acoustic features using NumPy/SciPy.
- Compare two feature sequences with constrained Dynamic Time Warping (DTW).
- Report measurements as **experimental similarity only**.

It does **not** recognize Arabic words, identify a specific letter, diagnose pronunciation, or judge Tajweed. MFCC + DTW is not a complete speech recognizer. A low distance does not prove correct recitation, and a high distance does not prove a mistake. Speaker, microphone, room, pitch, recitation style and timing can all affect the score.

No neural network, pretrained model, generative AI, or external recognition API is used.

## PC-independent development

The repository's GitHub Actions workflow runs the automated test suite in GitHub-hosted runners. The project owner does not need to install Python or run a PC locally.

The initial test suite uses generated signals only. Real Qur'anic recordings and expert-reviewed annotations are a separate required validation step; none are bundled here.

## Run in a hosted environment

From GitHub Actions, run the workflow **HRE acoustic prototype tests**. For manual local development by a contributor (not required of the project owner):

```bash
python -m pip install -r requirements.txt
python -m pytest -q
```

## Current modules

- `hre/audio.py`: safe WAV loading and PCM normalization.
- `hre/features.py`: bounded framing, mel filterbank and MFCC-style feature extraction.
- `hre/feature_transforms.py`: optional delta/delta-delta features and opt-in cepstral mean/variance normalization (CMVN).
- `hre/dtw.py`: memory-conscious constrained DTW with input validation and a compute budget.
- `hre/preprocess.py`: DC-offset removal and configurable pre-emphasis (no automatic gain control).
- `hre/spectral.py`: frame-level spectral centroid, spread, skewness, kurtosis, zero-crossing rate, RMS and spectral flux.
- `hre/quality.py`: descriptive clipping, RMS, DC-offset and low-energy measurements.
- `hre/analysis.py`: high-level comparison result with explicit research-only status.
- `hre/evaluation.py`: transparent false-correction, missed-error, precision/recall and abstention metrics for externally reviewed labels; it does not generate predictions.
- `data/`: privacy-conscious annotation schema and a documented CC0 candidate dataset; no audio is stored in Git.
- `tests/`: deterministic unit tests, including manifest schema checks.

## Automated tests

GitHub Actions runs the Python test suite on GitHub-hosted runners. The owner does not need a PC. Synthetic-signal tests verify numerical behaviour only; they do not demonstrate Arabic pronunciation accuracy.

## Next research gates

1. Review feature extraction against established signal-processing references.
2. Compare static MFCC, MFCC+delta, MFCC+delta+delta-delta, CMN and CMVN as separate ablations; do not assume normalization improves Hafs sound discrimination.
2. Add real, licensed, human-verified Hafs recordings only after provenance and consent are documented.
3. Establish speaker-independent train/validation/test partitions (no tuning on held-out audio).
4. Ask qualified Qur'an teachers to annotate target pronunciation contrasts.
5. Determine whether deterministic acoustic comparisons can distinguish the target contrasts at all. If not, report that limitation rather than inventing confidence.
6. Only after evidence exists, design phoneme/letter-level comparison and phone-first capture.

## Data and privacy

Do not commit student voice recordings, personal information, or private annotations. Keep test audio in approved private storage with consent and a retention policy. Record the source and license for every reference recording before use.
