# Hafs acoustic evaluation matrix — pre-data protocol

This document defines what must be measured before any automatic pronunciation feedback is considered.

## Unit of evaluation

Use a teacher-defined target contrast or recitation event, not an undifferentiated full-ayah similarity score. Each event needs:
- the expected Hafs target and precise time interval;
- a human-reviewed observed label, including an explicit uncertain/unclear category;
- the teacher's rationale and reviewer identity/role;
- recording speaker/session/device metadata under a privacy-safe pseudonymous ID;
- source/license/consent provenance and permitted use.

No student recording may be collected or retained without appropriate consent, clear purpose, access controls, and a retention/deletion policy.

## Dataset separation

- Split by speaker, not randomly by clip. A speaker must not occur in more than one of train/tuning/test partitions.
- Keep sessions and devices grouped where possible to prevent near-duplicate leakage.
- Freeze the held-out test set before tuning feature settings or thresholds.
- Have a second qualified reviewer adjudicate disagreements; preserve disagreement rather than forcing a label.
- Report results separately by target contrast, speaker, recording condition and reviewer agreement.

## Required ablations

Compare the same recordings and fixed splits using:
1. Static MFCC.
2. Static MFCC + delta.
3. Static MFCC + delta + delta-delta.
4. MFCC with mean subtraction only.
5. MFCC with mean/variance normalization.
6. Each of the above with DTW alignment and a simple non-DTW baseline.

Do not choose a winner using synthetic signals or aggregate accuracy alone. Any setting that reduces one error type while worsening false corrections must be explicitly reported.

## Metrics

At minimum report:
- false correction rate: correct target events incorrectly flagged;
- missed-error rate: teacher-confirmed errors not flagged;
- precision and recall per target contrast;
- confusion matrix including uncertain/abstain cases;
- speaker-held-out performance and confidence intervals;
- recording rejection rate for clipping, silence, noise or unsupported format;
- runtime and peak memory on a documented low-resource device profile.

A global accuracy figure is insufficient because frequent/easy targets can hide poor performance on rare or difficult contrasts.

## Safety behaviour

- A low similarity score is not a pronunciation diagnosis.
- If audio quality is poor, segmentation is uncertain, or evidence conflicts, return “unable to assess” rather than an error.
- No automatic correction claim is permitted without independent teacher validation.
- Never silently treat uncertain teacher labels as ground truth.
- Do not expose raw voice recordings in public CI logs or repository artifacts.

## Current blocker

The prototype currently has no real, licensed, teacher-labelled Hafs error corpus. Therefore these metrics cannot yet be calculated honestly. Synthetic tests validate code paths only.
