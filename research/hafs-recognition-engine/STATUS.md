# HRE prototype status

**Last updated:** 2026-11-28  
**Branch:** `research/hafs-recognition-engine-prototype`

## Current state

The isolated research foundation is committed. The Python package now contains:

- WAV loading and validation.
- PCM conversion and mono downmixing.
- DC-offset removal and configurable pre-emphasis.
- MFCC-style acoustic features.
- Frame-level spectral descriptors.
- Basic recording-quality measurements.
- Constrained DTW with a compute-budget guard.
- Optional MFCC delta/delta-delta transforms and opt-in CMVN.
- Feature frame-count and WAV file-size guards to bound accidental resource use.
- Transparent evaluation metrics for reviewed labels, including false corrections, missed errors and abstentions.
- A high-level comparison function that explicitly refuses to produce a pronunciation verdict.
- A privacy-conscious audio annotation manifest schema.
- GitHub Actions tests that run on hosted runners.

A candidate CC0 Quran recitation dataset (AQQD) has been researched and documented, with important coverage and annotation limitations.

## Test state

The GitHub Actions workflow has completed successfully for the code and tests at the time of the latest successful run. Every subsequent code change must be checked against the latest run before this status is considered current. The feature-transform and input-hardening changes have passed hosted CI individually; the newest evaluation-metrics change is still running.

The suite uses synthetic signals and schema fixtures. It checks software behaviour, not recitation correctness.

## What is not built

- No Arabic speech recognizer.
- No phoneme or letter classifier.
- No validated cross-speaker pronunciation detector.
- No student-facing pass/fail scoring.
- No Tajweed assessment.
- No browser microphone UI.
- No live Hafs Teacher integration.
- No reference recordings or teacher-labelled pronunciation-error corpus committed.

## Current milestone assessment

**Milestone 1 foundation: in progress.** The acoustic utilities exist, but the prototype has not yet been evaluated on authentic recitation recordings.

**Milestones 2–5: not started.** They depend on suitable reference data, a reviewed phonetic inventory, and evaluation by qualified Qur'an teachers.

## Release rule

Do not merge this branch into `main`, deploy it to the live Hifz Teacher, or describe it as an accurate pronunciation detector until:
1. Real, lawfully usable recitation audio is available.
2. The expected and observed phonetic labels are reviewed by qualified people.
3. Speaker-independent evaluation is completed.
4. False correction and missed-error rates are measured.
5. The owner explicitly approves integration.
