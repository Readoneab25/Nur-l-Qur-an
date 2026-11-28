# Hafs Recognition Engine — Acoustic Research Prototype

This is an isolated research workspace. It does not connect to or modify `hifz-teacher/`.

## Scope

The prototype contains deterministic audio-analysis utilities: WAV loading, preprocessing, MFCC-style and spectral features, constrained DTW, recording-quality checks and transparent evaluation metrics. It does not recognize Arabic words, identify a letter, diagnose pronunciation or judge Tajweed. A similarity score is not a correctness verdict.

No neural network, pretrained model, generative AI or external recognition API is used.

## Dataset and rights strategy

Read:
- `data/DATASET-SOURCING-DECISION.md` — source comparison and selection.
- `data/AQQD-IMPLEMENTATION.md` — AQQD as a correct-recitation diversity candidate only.
- `data/QAB-IMPLEMENTATION.md` — QAB as a word-alignment reference; its audio is not covered by the annotation licence.
- `data/TEACHER-ANNOTATION-PROTOCOL.md` — independent qualified teacher review, consent and held-out evaluation.
- `data/NABR-PARTNERSHIP-REQUEST-DRAFT.md` — draft request only; not sent.

Nabr is the best publicly documented fit for expert-reviewed Hafs learner-error labels, but its corpus is not openly licensed. A separate written agreement is required before any data access or use. AQQD is not a learner-error corpus. QAB is not phoneme-error labelled. Iqra'Eval public data has licensing/qualification limitations documented in the sourcing decision.

No third-party audio has been downloaded, committed or processed. No gated dataset conditions have been accepted.

## Data safeguards

- `hre/aqqd.py`: metadata-only AQQD inventory; never infers Hafs from broad 'Asim category.
- `hre/qab.py`: validates word-level timing and segmentation; keeps annotation reuse and audio rights separate.
- `hre/annotation.py`: validates teacher-reviewed annotation structure; requires two independent qualified Hafs teachers, qualification evidence references and independent adjudication.
- `hre/provenance.py`: fail-closed per-asset rights, consent, purpose and narration checks; requires guardian consent for minors.
- `hre/intake.py`: combined gate that requires a gold annotation, matching permissioned asset and verified private audio bytes before use.
- `hre/provenance.py`: bounded SHA-256 verification detects unexpected audio-file changes.
- `data/provenance.schema.json` and `data/annotation.schema.json`: machine-readable schemas.
- `data/*.example.json`: fictional examples only; never place real audio, personal identifiers, consent forms or qualification documents in Git.

The validators do not prove that a licence, consent or teacher qualification is genuine. Restricted evidence must be checked by an authorised human and stored outside the repository.

## Tests

GitHub Actions runs the test suite on hosted runners, so local PC access is not required. Synthetic-signal and fictional annotation tests validate software behaviour only; they do not establish pronunciation accuracy.

## Modules

- `hre/audio.py`: WAV loading and PCM normalization.
- `hre/features.py`: MFCC-style feature extraction.
- `hre/feature_transforms.py`: optional delta/delta-delta and CMVN.
- `hre/dtw.py`: constrained DTW with compute-budget guard.
- `hre/preprocess.py`: DC offset and pre-emphasis.
- `hre/spectral.py`: frame-level spectral descriptors.
- `hre/quality.py`: recording-quality measurements.
- `hre/analysis.py`: comparison output without pronunciation verdict.
- `hre/evaluation.py`: false-correction, missed-error and abstention metrics.
- `hre/aqqd.py`: AQQD metadata inventory.
- `hre/qab.py`: QAB word timing/segment metadata validation.
- `hre/annotation.py`: human annotation structure and gold-label gate.
- `hre/provenance.py`: rights, consent and per-asset provenance gate.

## PC-independent test command (optional for contributors)

```bash
python -m pip install -r requirements.txt
python -m pytest -q
```

## Release rule

Do not merge into `main` or integrate with live Hifz Teacher until lawful recordings, provenance, consent, teacher-reviewed learner-error labels and speaker-independent evaluation support the intended accuracy claims, and the owner explicitly approves integration.
