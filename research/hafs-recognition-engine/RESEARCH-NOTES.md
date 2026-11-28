# Research notes — non-neural acoustic comparison

**Updated:** 2026-11-28  
**Scope:** Literature and documentation notes for the isolated HRE prototype.

## What the current prototype actually does

The prototype computes frame-level MFCC-style descriptors and uses constrained Dynamic Time Warping (DTW) to compare two recordings. These are deterministic signal-processing and dynamic-programming methods. There is no trained classifier, neural network, LLM, or speech-recognition API.

This is a baseline experiment only. It is not an Arabic speech recognizer and cannot infer the letter or word a student pronounced.

## Findings from documentation and literature

### MFCCs are descriptors, not phoneme labels

The librosa documentation describes MFCCs as coefficients derived from a mel-scaled spectrum and documents their parameters and output shape. They describe broad spectral shape; they do not label Arabic phonemes.

References:
- https://librosa.org/doc/latest/generated/librosa.feature.mfcc.html
- https://librosa.org/doc/latest/auto_tutorials/01-intro/07-timbre.html

### DTW helps align timing, but speaker variability is a major limitation

A technical overview of speech recognition describes DTW as matching a test feature sequence to stored templates while accounting for speaking-rate variation. The same discussion identifies lack of a statistical mechanism for speaker differences as a drawback of classic template DTW.

Reference:
- https://publications.csail.mit.edu/lcs/pubs/pdf/MIT-LCS-TR-642.pdf

Research on speaker-dependent DTW systems also notes that adverse recording conditions, noise and volume differences remain challenging. This reinforces that a single template and raw distance score are not enough for a student-facing pronunciation verdict.

References:
- https://pmc.ncbi.nlm.nih.gov/articles/PMC3919707/
- https://pubmed.ncbi.nlm.nih.gov/24520317/

## Engineering consequences

1. Keep DTW as a timing-alignment experiment, not the final decision-maker.
2. Do not compare a student's full recitation against one reciter and treat the distance as a pronunciation grade.
3. Reference recordings need multiple speakers, carefully reviewed phonetic labels and consistent segmentation.
4. Evaluate on speakers and sessions excluded from algorithm tuning.
5. Compare same-speaker and cross-speaker conditions separately to expose speaker dependence.
6. Evaluate each Arabic sound contrast separately; aggregate "accuracy" can hide severe weaknesses for particular letters.
7. Record microphone, sample rate, channel count, clipping and noise conditions where possible.
8. Never convert a similarity score into a probability unless a separate, valid calibration study supports that interpretation.

## Current open research question

Can deterministic acoustic features plus template alignment distinguish the target Hafs pronunciation contrasts across different speakers and phones with acceptably low false correction rates?

This cannot be answered with synthetic tones. It requires consented, licensed, human-annotated recitation recordings and independent teacher review. Until those materials are available, the engine remains an experimental acoustic comparison lab.

## Next experiments

- Add and compare static MFCC, delta MFCC and delta-delta MFCC features.
- Compare raw feature distance with per-utterance cepstral normalization as separate experimental modes; normalization must not be assumed to improve pronunciation evidence.
- Compare fixed and constrained DTW windows under different speaking rates.
- Investigate energy-aware segmentation and pause handling without deleting weak consonants or breathy sounds.
- Measure compute time and memory for realistic recitation lengths.
- Define a phonetic test matrix with a qualified teacher before implementing letter-specific claims.
