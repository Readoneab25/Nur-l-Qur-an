# Quran recognition engine — implementation status

This branch establishes the reference-aware tracking layer independently of Android audio capture. The tracker is pure JavaScript and can run in the browser or Node.

## Node tests

```sh
node --test engine-tests/quran-tracker.test.js
```

## Implemented in this change

- Added `hifz-teacher/quran-tracker.js`, using the existing `HifzMatcher` normalisation and tolerant Arabic word comparison.
- Supports committed and partial hypotheses, confidence-aware `matched` / `uncertain` states, cursor advancement, bounded backtracking for repeated ayahs, insertions, and delayed `missed` marking after a later word and a 2.5-second pause.
- Added scripted Node tests for correct recitation, skipped words, repeated ayahs, restarts, noisy insertions, low confidence, partial hypotheses, and optional words.
- Existing speech-recognition and app feature code is left unchanged.

## Acceptance criteria still open

This is **not yet the native offline ASR engine**. These items remain unimplemented and must not be inferred from this branch:

- Android `AudioRecord` continuous capture, VAD, audio-focus recovery and level events.
- Kaldi-compatible 80-bin fbank implementation and reference-vector parity tests.
- ONNX Runtime dependency, model loading/inference, CTC decoding, token timing and LocalAgreement-2 stabilisation.
- Pinned model manifest, resumable model download, SHA-256 verification and delete/status APIs.
- Capacitor `NurRecognizer` registration, Web Speech bridge, native Settings controls and visible fallback.
- JVM tests, WER/CER corpus harness, measured accuracy/performance, Android API compile check and device testing.
- Tracker is not yet wired into the current Hifz rendering path; current matcher call sites remain unchanged.

The model revision, feature implementation, token file and model checksum must be pinned and independently verified before a production manifest is committed. Do not put model weights in the APK. Do not distribute the non-commercial streaming model with the paid app.

## Device and performance status

No phone tests were run. There are no measured WER, CER, latency, CPU, battery or RAM claims.
