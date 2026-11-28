# Hafs Recognition Engine (HRE) — Project Plan

**Status:** Planning approved; implementation not yet started  
**Recorded:** 2026-11-28  
**Repository:** `Readoneab25/Nur-l-Qur-an`  
**Working branch:** `docs/hafs-recognition-engine-roadmap`  
**Existing application:** `hifz-teacher/`

## 1. Purpose

Develop a more accurate recitation-recognition engine for Hafs Teacher. The first and most important goal is **Arabic pronunciation detection**. Tajweed assessment is a later phase.

The engine should determine, as reliably as possible, what sounds the student actually pronounced, compare those sounds with the expected Hafs recitation, and identify likely pronunciation differences without issuing unjustified corrections.

This is a research and engineering project. Accuracy must be demonstrated with recordings and human-verified references; it must never be assumed from a convincing demo.

## 2. Agreed constraints and decisions

1. **No generative AI** and no hosted AI transcription/recognition APIs (including Groq or OpenAI APIs).
2. The current direction is a non-AI, algorithmic approach: signal processing, acoustic feature analysis, phonetic representations, deterministic comparison and Quran-aware alignment.
3. Do not introduce pretrained neural speech-recognition models or machine-learning classifiers under the current no-AI decision.
4. Traditional statistical methods such as Hidden Markov Models must not be treated as automatically compliant with the no-AI requirement. They are out of scope unless the project owner explicitly revisits and approves that boundary.
5. **The owner must not need a PC** to develop, run, test or use the project. Prefer GitHub-connected/cloud development and hosted execution. The owner should be able to carry out practical recitation tests using a phone and browser.
6. Do not assume cloud compute, storage, bandwidth or hosting will remain free. Compare free-tier limits and costs before selecting a hosted runtime; do not create paid resources or incur charges without approval.
7. Work on the recognition engine separately from the live Hifz Teacher implementation.
8. Preserve the current Hifz Teacher interface and working features. Do not replace or disrupt its current listener until the new engine passes agreed tests.
9. Do not make production changes, deploy a replacement listener, or change production data without explicit approval.
10. Tajweed assessment is secondary and must wait until pronunciation recognition has been evaluated.

## 3. Primary product goals

The first version should investigate and progressively support:

- Capturing recitation audio reliably on supported phones and browsers.
- Detecting speech and pauses without chopping off important sounds.
- Analysing acoustic properties of the student's recitation.
- Comparing sounds against suitable, human-verified reference material.
- Aligning recited sounds and words with the expected Quranic passage.
- Identifying possible letter/sound substitutions, omissions, repetitions and sequence deviations.
- Tracking the student's position through words and ayahs.
- Handling different voices, speeds, microphones and recording conditions.
- Showing an uncertainty state instead of claiming an error when evidence is insufficient.

**Important distinction:** identifying the intended word is not the same as verifying that every letter was pronounced correctly. A text match alone is not proof of correct pronunciation.

## 4. Candidate technical approach

These are candidates to investigate, not final technology choices:

| Area | Candidate techniques | Purpose / caution |
|---|---|---|
| Audio capture | Browser MediaRecorder / Web Audio API | Capture audio from the student's device |
| Preprocessing | NumPy, SciPy, filters, resampling, amplitude normalization | Prepare audio consistently; avoid removing meaningful speech cues |
| Speech segmentation | Energy-based voice activity detection and pause analysis | Locate speech regions; test carefully with quiet recitation |
| Acoustic features | Spectrograms, MFCCs, formant and temporal measurements where appropriate | Describe sound characteristics; no single feature proves a letter |
| Reference comparison | Dynamic Time Warping (DTW) and carefully designed distance measures | Compare time-varying acoustic patterns; sensitive to reference quality and speaker differences |
| Phonetic representation | A documented Arabic/Hafs phonetic inventory and expert-reviewed annotations | Define what sounds and contrasts the engine is intended to assess |
| Quran alignment | Deterministic sequence alignment against verified Quran text and phonetic sequences | Track passage position, omissions, repetitions and order |
| Application integration | JavaScript frontend; Python service only if tests show it is needed | Keep the website integration maintainable |

DTW is a comparison method, not a complete speech recognizer. Signal processing and reference matching alone may not generalize across speakers. This is a major research risk and must be tested before choosing the final architecture.

## 5. Reference data and validation

A credible pronunciation detector requires reference material, not just Quran text.

Investigate a lawful, appropriately licensed and human-verified dataset containing:

- Correct Hafs recitation recordings.
- Reliable word/phoneme boundaries where available.
- Expert-reviewed phonetic annotations.
- Recordings from multiple reciters and recording conditions.
- Carefully labelled examples of pronunciation contrasts, where available.
- A clear record of source, license, attribution and permitted use.

Do not assume one reciter's voice is the only correct acoustic template. The system must distinguish pronunciation characteristics from harmless speaker, pitch, pace and microphone differences.

Any recordings collected from students must be handled with consent, privacy protection and a defined retention policy. Do not publish private recordings in the repository.

Qualified Qur'an teachers should validate reference pronunciations and the interpretation of possible errors. The engine must not present an unvalidated algorithmic guess as a definitive religious or educational judgement.

## 6. Development milestones

### Milestone 0 — Audit and research
- Reinspect the current `hifz-teacher` listener and its data flow.
- Document its existing behaviour and known limitations.
- Survey suitable non-neural signal-processing and comparison methods.
- Check available reference recordings, annotations, licenses and dataset suitability.
- Decide whether a browser-only engine or a cloud-hosted Python service is technically and financially viable.
- Record a baseline using the existing listener before attempting replacement.

**Exit condition:** written technical design, data plan, constraints and measurable test plan approved.

### Milestone 1 — Isolated audio and comparison prototype
- Create a separate HRE workspace; do not modify the live listener.
- Implement audio capture/ingestion and preprocessing.
- Build a small, lawful reference set for controlled experiments.
- Implement and compare basic acoustic features and DTW.
- Display comparison output for testing, not as authoritative student feedback.

**Exit condition:** repeatable prototype tests on a small, documented dataset.

### Milestone 2 — Arabic phonetic and Quran alignment foundation
- Define the initial phonetic inventory with expert review.
- Investigate difficult Arabic sound contrasts.
- Add Quran passage, ayah and word sequence alignment.
- Test likely omissions, repetitions, substitutions and position tracking.
- Add an explicit uncertain/insufficient-evidence outcome.

**Exit condition:** measured results on recordings not used to tune the prototype.

### Milestone 3 — Robustness and accuracy improvement
- Test different speakers, recitation speeds, phones, microphones and background conditions.
- Measure false alarms and missed errors separately.
- Investigate speaker normalization and timing variation without erasing meaningful pronunciation differences.
- Compare algorithm variants against the same fixed test set.
- Keep a regression suite so changes cannot silently make existing cases worse.

**Exit condition:** results meet thresholds agreed before testing; no claims of broad accuracy without evidence.

### Milestone 4 — Controlled Hafs Teacher integration
- Integrate behind a feature flag or isolated test route.
- Preserve the existing UI and listener as fallback.
- Do not change the production experience without explicit approval.
- Test phone-browser microphone permissions, latency, reconnection and long sessions.

**Exit condition:** owner approval after side-by-side testing and successful regression checks.

### Milestone 5 — Tajweed research (later)
Only after pronunciation recognition has a defensible evaluation:
- Select specific Tajweed rules for study.
- Define observable acoustic evidence for each rule with qualified teachers.
- Build separate labelled test cases and rule-specific evaluation.
- Report unsupported or uncertain cases honestly.

## 7. Evaluation plan

Track separate metrics rather than using one vague accuracy score:

- Phoneme/letter contrast accuracy on labelled test cases.
- Word sequence and alignment accuracy.
- Omission and repetition detection precision/recall.
- False correction rate (especially important).
- Missed-error rate.
- Uncertain-result rate.
- Performance across speakers and devices.
- Processing delay and failure/recovery rate.

Maintain three distinct datasets:
1. **Development set** — used to design and tune algorithms.
2. **Validation set** — used to compare candidate changes.
3. **Held-out test set** — kept separate until evaluation to estimate generalization.

Do not tune and report final accuracy on the same recordings. Record the algorithm version, test-set version and evaluation date for every result.

## 8. Safety and quality rules

- Never mark a recitation wrong solely because a generic text recognizer disagrees.
- Never turn low-confidence acoustic differences into definite corrections.
- Distinguish pronunciation feedback from Tajweed feedback.
- Avoid penalizing a student's voice, pitch, accent or natural pace when those are not the target.
- Provide a way to replay the relevant passage and seek a human teacher's review.
- Do not claim the engine replaces a qualified Qur'an teacher.
- Keep the existing working app available until the replacement is proven better.

## 9. Open decisions — not yet approved

The following must be researched before implementation choices are locked:

- Browser-only processing versus a hosted Python service.
- Which hosting option can handle audio processing within a sustainable free or approved budget.
- Which reference recordings and phonetic annotations can legally be used.
- Which acoustic features are actually useful for the selected Arabic contrasts.
- Whether phone hardware and browser support are sufficient for any desired offline processing.
- Initial test passage and minimum dataset size.
- Numerical acceptance thresholds for each metric.

No paid service, new production deployment, or production integration is authorized by this planning document.

## 10. Immediate next actions

1. Audit the current Hifz Teacher recognition code and record a baseline.
2. Research non-neural Arabic phonetic recognition and audio-alignment methods.
3. Identify suitable licensed Hafs reference recordings and expert annotation options.
4. Design a phone-first, PC-independent prototype workflow.
5. Build the isolated prototype only after the above decisions are documented.

---

**Project principle:** Build the most reliable pronunciation detector we can validate, not the most impressive-looking demo. Accuracy, uncertainty handling, teacher validation, regression testing and preservation of the existing Hifz Teacher experience take priority over speed of implementation.
