# HRE prototype status

**Last updated:** 2026-11-28  
**Branch:** `research/hafs-recognition-engine-prototype`

## Current state

The isolated research foundation is committed. The Python package contains:
- WAV loading, PCM conversion and mono downmixing.
- DC-offset removal and configurable pre-emphasis.
- MFCC-style features and optional delta/delta-delta transforms.
- Optional CMVN, constrained DTW and bounded compute/memory guards.
- Frame-level spectral descriptors and recording-quality diagnostics.
- Transparent evaluation metrics for false corrections, missed errors and abstentions.
- A comparison API that refuses to issue a pronunciation verdict.
- AQQD metadata-only filename inventory and fail-closed Hafs/rights/teacher approval gate.
- A teacher-annotation structural validator requiring two independent reviewers, explicit narration metadata, valid segment timing and independent adjudication.
- A written teacher annotation protocol covering consent, privacy, reviewer disagreement, held-out speaker splits and evaluation metrics.
- GitHub Actions tests on hosted runners.

## Latest hosted test

The latest workflow run for the Surah-specific verse-bound and independent-adjudicator validation commit completed successfully:
- Run: 56
- Commit: `2afcf1262b7bc9b43fc43364f8ca79495f323cd8`
- Result: success

The test suite uses synthetic signals and fictional annotation fixtures. It validates software behaviour only; it does not prove recitation correctness or teacher qualification.

## AQQD decision

AQQD is selected as the first candidate for correct-recitation acoustic-diversity research. Its paper reports 24,183 WAV clips, 309 reciters, 70 Surahs, and a CC0 1.0 dataset deposit. It reports S5 as the broad 'Asim al-Kufi category. This does not automatically identify each S5 clip as Hafs 'an 'Asim.

The paper explicitly says the current release has no separate transcript, phonetic alignment or precomputed feature files. It reports manual review of reciter identity, Qira'at labels, pronunciation clarity, segmentation and authenticity. This is not the same as phoneme-level learner-error annotation.

No audio has been downloaded, committed or processed. The metadata parser and approval gate are implemented, but actual source files still require Dataverse metadata/provenance inspection and per-recording riwayah confirmation before any selected sample can be approved.

## What is not built

- No Arabic speech recognizer or phoneme/letter classifier.
- No validated cross-speaker pronunciation detector.
- No student-facing pass/fail scoring.
- No Tajweed assessment.
- No browser microphone UI.
- No live Hifz Teacher integration.
- No real teacher-labelled learner-error corpus.

## Remaining evidence gates

1. Verify exact AQQD file-level metadata, narration and provenance for a small candidate subset.
2. Confirm rights/terms against the actual Dataverse deposit and source documentation.
3. Obtain a separate consented learner dataset with two independent qualified Hafs teacher reviews and adjudication.
4. Validate on unseen speakers, devices and recording environments.
5. Measure false corrections, missed errors, abstention and per-error-class performance.
6. Only then assess whether the deterministic non-AI approach can meet a useful accuracy threshold.

## Release rule

Do not merge this branch into `main`, deploy it to live Hifz Teacher, or describe it as an accurate pronunciation detector until the evidence gates are met and the owner explicitly approves integration. Production files remain untouched.
