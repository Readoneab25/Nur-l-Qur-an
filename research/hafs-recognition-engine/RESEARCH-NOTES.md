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

## Temporal derivatives and cepstral normalization

A speech-signal-processing tutorial from Columbia describes delta coefficients as local temporal slopes, typically estimated over a 50–100 ms window, and describes cepstral mean normalization as a way to reduce slowly varying channel effects. Standard speech feature pipelines often append delta and delta-delta features to static MFCCs. These are established feature-engineering options, not evidence that they improve a specific Quranic pronunciation task.

References:
- Daniel P. W. Ellis, *An Introduction to Signal Processing for Speech*: https://www.ee.columbia.edu/~dpwe/pubs/Ellis10-introspeech.pdf
- MathWorks MFCC documentation: https://www.mathworks.com/help/audio/ref/mfcc.html
- Torchaudio MFCC documentation: https://docs.pytorch.org/audio/stable/generated/torchaudio.transforms.MFCC.html

Implementation added in this branch:
- Regression-window delta coefficients and optional delta-delta coefficients.
- Optional per-utterance cepstral mean/variance normalization (CMVN).
- A frame-count guard to bound feature extraction allocations.

CMVN is deliberately opt-in. Removing per-recording mean/variance can suppress channel and speaker differences, but may also remove absolute spectral evidence that matters for a target contrast. Delta features can capture transitions, but can amplify noise and segmentation artifacts. Both must be compared as ablations on expert-labelled, speaker-independent Hafs recordings before choosing defaults.

## Arabic phonetic evidence — useful, but not directly transferable

Arabic phonetics research shows that some consonant contrasts are cued by several acoustic properties, not one universal frequency threshold. For example, studies of plain versus emphatic coronal consonants discuss combinations of voice-onset time, spectral properties of stop bursts, and changes in adjacent-vowel formants (including F1/F2). These findings support investigating richer, time-local acoustic features rather than treating a whole-word MFCC distance as a letter detector.

References:
- Kulikov, *Voice and Emphasis in Arabic Coronal Stops: Evidence for Phonological Compensation* (2021/2022): https://pmc.ncbi.nlm.nih.gov/articles/PMC9185181/
- Jongman, Herd & Al-Masri, *Acoustic Correlates of Emphasis in Arabic* (ICPhS 2007): https://www.icphs2007.de/conference/Papers/1235/1235.pdf
- El-Halees, *The role of F1 in the place-of-articulation distinction in Arabic* (1985): https://doi.org/10.1016/S0095-4470(19)30760-0

**Critical caveat:** these studies examine particular Arabic varieties, speakers and experimental speech contexts. They are not a validated acoustic specification for Qur'anic recitation in Hafs 'an 'Asim. We must not directly copy their numerical thresholds or assume dialect speech patterns map exactly to tajwid-governed recitation. A qualified Qur'an teacher and a phonetician must define and review the actual target contrasts.

## Implication for the next feature work

A future feature-analysis experiment should extract time-local measures around candidate consonant and vowel intervals (for example, spectral moments for frication/bursts and formant trajectories for adjacent vowels) alongside MFCCs. These measurements should be presented as raw/derived evidence for expert review, not automatic pass/fail labels.
