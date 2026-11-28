# Hafs Recognition Engine — Acoustic Research Prototype

This directory is an isolated research workspace. It does not connect to or modify `hifz-teacher/`.

## Scope and limitations

The prototype provides deterministic audio-analysis utilities: WAV loading, preprocessing, MFCC-style and spectral features, constrained DTW and transparent evaluation metrics. It does not recognize Arabic words, identify a specific letter, diagnose pronunciation or judge Tajweed. A similarity score is not a correctness verdict.

No neural network, pretrained model, generative AI or external recognition API is used.

## PC-independent development

GitHub Actions runs the automated test suite on GitHub-hosted runners. The project owner does not need to install Python or run a PC locally.

## Current modules

- `hre/audio.py`: safe WAV loading and PCM normalization.
- `hre/features.py`: bounded framing, mel filterbank and MFCC-style feature extraction.
- `hre/feature_transforms.py`: optional delta/delta-delta features and opt-in CMVN.
- `hre/dtw.py`: constrained DTW with input validation and compute budget.
- `hre/preprocess.py`: DC-offset removal and configurable pre-emphasis.
- `hre/spectral.py`: frame-level spectral descriptors.
- `hre/quality.py`: clipping, RMS, DC-offset and low-energy measurements.
- `hre/analysis.py`: research-only comparison result; no pronunciation verdict.
- `hre/evaluation.py`: false-correction, missed-error, precision/recall and abstention metrics.
- `hre/aqqd.py`: metadata-only AQQD filename inventory and fail-closed reference approval gate.
- `hre/annotation.py`: structural validator for independent human reviews and gold-label eligibility; it does not judge correctness or credentials.
- `data/AQQD-IMPLEMENTATION.md`: dataset selection, caveats and controlled-use gates.
- `data/TEACHER-ANNOTATION-PROTOCOL.md`: reviewer workflow, consent, adjudication and held-out evaluation rules.
- `data/`: metadata schemas and documentation only; no audio is committed.
- `tests/`: deterministic software tests.

## Tests

The latest hosted CI run passed on commit `2afcf1262b7bc9b43fc43364f8ca79495f323cd8` (run 56). Synthetic-signal and fictional annotation tests validate code behaviour, not Arabic pronunciation accuracy.

## Dataset decision

AQQD is the selected first candidate for correct-recitation acoustic-diversity research. It reports 24,183 WAV recordings from 309 reciters across 70 Surahs, under a stated CC0 1.0 dataset release. The paper reports S5 as 'Asim al-Kufi, but that broad category is not sufficient to automatically approve each file as Hafs 'an 'Asim.

The paper states that this release has no separate transcripts, phonetic alignments or precomputed features. Its manual review of reciter identity, Qira'at attribution, pronunciation clarity, segmentation and authenticity is valuable, but is not a teacher-labelled learner-error dataset. No audio has been downloaded or committed.

Read `data/AQQD-IMPLEMENTATION.md` before any data access.

## Run locally (optional for contributors)

```bash
python -m pip install -r requirements.txt
python -m pytest -q
```

## Release rule

Do not merge into `main` or integrate with live Hifz Teacher until authentic recordings, provenance/rights, teacher-reviewed labels and speaker-independent evaluation support the intended accuracy claims, and the owner explicitly approves integration.
