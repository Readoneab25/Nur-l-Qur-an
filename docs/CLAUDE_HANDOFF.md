# Claude handoff — Native Quran ASR audit

**Repository:** `Readoneab25/Nur-l-Qur-an`  
**Working branch:** `engine/native-quran-asr`  
**Pull request:** https://github.com/Readoneab25/Nur-l-Qur-an/pull/2  
**Audited head:** `c0be8faf20b6c6e2c7eb8a5d1348888398b15bb2`  
**Audit date:** 2026-12-19

## Executive result

The work in this branch is a tested JavaScript reference-aware word tracker only. It is **not** a functioning native/offline ASR engine yet. Keep PR #2 as draft. Do not merge, release, or advertise offline recognition until the native implementation builds and passes the acceptance tests below.

I audited the live GitHub branch and the official sherpa-onnx Java API source. I also drafted native Java/plugin/JS files during the previous assistant session, but those blobs were never committed into the branch. They are not part of the repository and must not be treated as completed code. Do not copy them wholesale: the Java calls in those drafts do not match the official Java API.

## Verified repository state

- Branch head is `c0be8faf20b6c6e2c7eb8a5d1348888398b15bb2`.
- PR #2 is open and draft, targeting `main`.
- Base `main` was not modified by this work.
- The two existing workflow runs for the tracker both completed successfully:
  - push run `50430437482`
  - pull-request run `50430466557`
- Both runs execute `node --test engine-tests/quran-tracker.test.js`; neither is an Android build.
- Existing implementation: `hifz-teacher/quran-tracker.js`, tests in `engine-tests/quran-tracker.test.js`, workflow `.github/workflows/quran-tracker.yml`.
- `docs/ENGINE_STATUS.md` correctly says the native capture, inference, model download, bridge, integration, Android build and device testing remain unimplemented.

## Important sherpa-onnx API findings

The official Java sources were checked directly in the upstream `k2-fsa/sherpa-onnx` repository:

- `OfflineZipformerCtcModelConfig` is builder-based: `OfflineZipformerCtcModelConfig.builder().setModel(path).build()`. It does not have a public no-argument constructor or a `setModel` method on the built config.
- `OfflineModelConfig` is builder-based: use `OfflineModelConfig.builder().setZipformerCtc(ctc).setTokens(tokensPath).setNumThreads(2).setDebug(false).build()`.
- `OfflineRecognizerConfig` is builder-based: use `OfflineRecognizerConfig.builder().setOfflineModelConfig(modelConfig).setDecodingMethod("greedy_search").build()`.
- The recognizer constructor takes one argument: `new OfflineRecognizer(recognizerConfig)`, not `new OfflineRecognizer(null, config)`.
- `OfflineStream` exposes `acceptWaveform(float[], int)` and an explicit `release()`; it is not an `AutoCloseable` resource. Do not use Java try-with-resources around it. Release it in `finally`.
- `OfflineRecognizerResult` exposes `getText()`, `getTokens()`, and `getTimestamps()`. The Java API does not expose calibrated per-word confidence/posterior values for greedy CTC; do not invent confidence scores.
- The model card states the model uses 16 kHz mono audio and 80-bin Kaldi-compatible log-mel features (25 ms frame / 10 ms shift); sherpa-onnx performs feature extraction. Do not implement a second independent fbank path unless there is a concrete need and parity tests.

Upstream references:
- Android Java setup: https://k2-fsa.github.io/sherpa/onnx/java-api/android.html
- Gradle examples / JitPack: https://github.com/k2-fsa/sherpa-onnx/tree/master/java-api-examples/gradle-examples
- Java API source: https://github.com/k2-fsa/sherpa-onnx/tree/master/sherpa-onnx/java-api/src/main/java/com/k2fsa/sherpa/onnx

Pin one known sherpa-onnx release and verify the exact API at that tag. Do not paste an unverified dependency version or mix API signatures from different versions. Official Android docs show a JitPack Android dependency and repository configuration; current Gradle examples also document split JVM/native artifacts to avoid packaging every platform's native libraries. Choose the Android-compatible artifact and ABI packaging deliberately, then verify APK contents.

## Model facts and cautions

Candidate model: https://huggingface.co/Abdou/quran-asr-tiny

The model card describes:
- approximately 16.4M parameters and an int8 ONNX file around 18.9 MB;
- 16 kHz mono input; 80-dimensional log-mel features;
- 31 CTC tokens including blank, with Arabic letters and a word separator;
- no diacritics in recognition output;
- greedy CTC decoding and Uthmani-style spelling conventions.

The public Quran-Lab discussion reports 6.94% WER / 2.81% CER for the model's 600-clip evaluation. However, the discussion also documents overlap between some benchmark audio and training data, and the leaderboard declined the submission on that basis. These are author-reported benchmark results, not independent validation of this app or of ordinary users on a phone. Do not market them as expected app accuracy.

The model weights are labelled MIT by the publisher, but the model card says training datasets have their own terms. Review every training-data term and attribution requirement before any commercial use. Do not assume the model-weight licence grants commercial rights to all training material.

Model references:
- https://huggingface.co/Abdou/quran-asr-tiny
- https://huggingface.co/spaces/Quran-Lab/quranic-asr-leaderboard/discussions/4

The tiny model's exact token-file SHA-256 and pinned revision must be fetched and independently verified before adding a production manifest. Do not reuse a checksum from a different model variant simply because the token file looks similar. Verify the ONNX checksum at the exact pinned revision as well.

## Architecture recommendation for the next implementation

1. Preserve the current JS tracker and its passing tests. Treat it as the reference-state layer, not the recognizer.
2. Implement a small Capacitor Android plugin with a strict, documented event contract: `partial`, `final`, `level`, `state`, plus explicit `start`, `pause`, `resume`, `stop`, `getEngineStatus`, `downloadModel`, and `deleteModel` methods.
3. Use sherpa-onnx for both feature extraction and offline Zipformer-CTC decoding. Start with a single recorded WAV inference test before implementing live microphone capture.
4. Keep microphone capture, model inference, and UI dispatch off the main thread. Use bounded buffers, explicit stream/recognizer release, lifecycle-safe shutdown, and audio-focus handling. Avoid a continuously re-decoded long rolling window as the final streaming design until latency and duplicate-word behavior are measured.
5. Add a model manifest only after both file hashes, exact revision, file sizes, HTTPS URLs and licences are verified. Download into app-private storage, verify hashes before atomic install, and make failed/interrupted downloads recover safely.
6. Add an explicit Settings selector and fallback to Android speech if the model is missing, unsupported or fails. Do not silently claim the offline engine is active.
7. Wire final recognised text into the existing Quran tracker/Hifz UI. The recognizer must not directly mark words correct without the tracker/reference comparison.
8. Make the UI clear that output is unvowelled recognition text and may be wrong. Do not present recognition as Tajweed assessment or teacher-level pronunciation judgement.

## Acceptance checklist — must be completed before PR is ready

- [ ] Pin a sherpa-onnx release; compile a minimal Android Java example against the exact dependency.
- [ ] Verify the ONNX and token file checksums from the pinned Hugging Face revision.
- [ ] Add JVM/unit coverage for CTC token-to-word segmentation, timestamps, repeated words and Arabic normalization.
- [ ] Add an offline WAV smoke test with known expected text.
- [ ] Build the generated Capacitor Android project in GitHub Actions.
- [ ] Confirm the APK contains the intended Android ABI native library and does not package irrelevant desktop libraries.
- [ ] Test model download, interrupted download, hash mismatch, deletion, app restart and offline startup.
- [ ] Test microphone permission denial/grant, pause/resume, audio-focus interruption, background/foreground transitions and explicit stop.
- [ ] Test on a physical low-memory Android phone; record cold-start time, decode latency, peak RAM, CPU and battery impact.
- [ ] Run an appropriately licensed, held-out recitation set through the same Android inference path; report WER/CER with dataset, reciters, conditions and limitations.
- [ ] Confirm no raw audio leaves the device.
- [ ] Keep the PR draft until all required build and test checks pass.

## Exact next action for Claude

Please continue from branch `engine/native-quran-asr` at the audited head above. First implement and compile a minimal sherpa-onnx Android inference smoke test using the exact builder API and a pinned release. Do not start by integrating the uncommitted prototype drafts. Then add microphone capture and bridge integration in small commits, running Android CI after each stage. Keep `main`, the deployed site, and production app/database untouched. Do not mark the task complete until the acceptance checklist is evidenced by CI and device results.
