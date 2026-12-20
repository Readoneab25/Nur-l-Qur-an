# Engine status (reviewed by Claude, supersedes the "implemented" claims in CLAUDE_HANDOFF.md)

## Verified facts
| Claim in the handoff | What I checked | Result |
| --- | --- | --- |
| "The Android sherpa-onnx API is builder-based Java" | Downloaded the official Android AAR `sherpa-onnx-2.0.4.aar` (58,117,176 bytes, sha256 `1a0408dd…905efc`) and ran `javap` on its `classes.jar` | **Wrong for Android.** The AAR ships the **Kotlin** API: config classes have a public no-argument constructor plus setters (`new OfflineZipformerCtcModelConfig(); setModel(..)`, `new OfflineModelConfig(); setZipformerCtc(..); setTokens(..)`, `new OfflineRecognizerConfig(); setModelConfig(..)`), and `new OfflineRecognizer(null, config)` loads from file paths. The builder style belongs to the desktop JVM jar. |
| Direct Java calls cannot be compiled | `native/android/QuranAsrEngine.java.tpl` is compiled with `javac` against the real `classes.jar` and Android 14 stubs | **Compiles** (also all other generated Java). |
| Pinned release | `k2-fsa/sherpa-onnx` latest release is `v2.0.4`; the Python wheel `sherpa-onnx 2.0.4` exposes `OfflineRecognizer.from_zipformer_ctc(model, tokens, num_threads, …)` | Matches what `engine-tests/wer_smoke.py` uses. |
| Model choice | Model cards: `quran-asr-tiny` (MIT, 19 MB int8, overall WER 7.08, **phone 18.34**), `quran-asr-small` (33M params, 36 MB int8, overall **4.49**, **phone 10.45**, benchmark clips not used for training) | Default is now **small**; **tiny** kept as the lite option. The licence of *small* is not stated in the text I could read: `scripts/verify-model.py` reads it from the Hub API and CI prints it. Do not ship before confirming. |

## What exists on this branch
- `quran-tracker.js` + tests (unchanged, 7 tests pass).
- **Native engine** (templates copied by `scripts/prepare-android.mjs`, enabled unless `ENGINE=0`): `AsrWord`, `WordSegmenter`, `HypothesisStabilizer` (pure Java, 21 checks in `engine-tests/EngineTests.java`), `ModelStore` (HTTPS host allow-list, resume, SHA-256 per file, atomic install, refuses files without a pinned hash), `QuranAsrEngine` (AudioRecord capture, adaptive VAD, 8 s sliding window decoded every 300 ms while speech, never stops by itself, mic reopen on loss), `NurRecognizerPlugin` (status, download, delete, start/stop/pause/resume, events `words`/`level`/`state`/`downloadProgress`, `getDebug`).
- Page side: `native-quran-engine.js` (Web-Speech-shaped results, Settings group, auto fallback to Android speech after two failures), `engine-manifest.json`.
- CI: `.github/workflows/engine.yml` (unit tests, model checksums + real-audio WER on EveryAyah, Android build with APK content check).

## Not done / not verified (honest list)
1. **Checksums are not pinned yet.** The manifest has empty `sha256`; the app refuses to install until `scripts/verify-model.py --write` (or CI output) fills them. I could not download from Hugging Face from my sandbox.
2. **No device test.** Nothing here has run on a phone: mic capture, decode latency, battery, RAM are unmeasured.
3. **No WER measured yet.** The CI job is written; numbers appear after its first run.
4. Accuracy features still open: reference-aware CTC forced alignment (phase 2), wiring `quran-tracker.js` into the Hifz page (the engine currently feeds the existing matcher through Web-Speech-shaped results), streaming model option.
5. 32-bit-only phones are not supported by this build (arm64-v8a only); they keep the Android speech engine.
