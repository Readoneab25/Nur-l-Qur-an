# Task for the engine builder: native, offline, continuous Quran recitation recognition

You are a senior Android + speech engineer. Build the work below in the GitHub repo **Readoneab25/Nur-l-Qur-an**. Work on a new branch `engine/native-quran-asr` and open a pull request into `main`. Do **not** push to `main`. A reviewer (Claude) will inspect and edit your PR, so keep commits small and explain choices in the PR description.

## 1. What this app is
A Quran app (Hifz memorisation, reader, reciters, prayer times, adhkar). The web app lives in `hifz-teacher/` (plain JS, no bundler) and is deployed to Cloudflare Pages. The Android app is a **Capacitor 9** shell that loads that site; native code lives as **templates** in `native/android/*.java.tpl` and is copied into a freshly generated Android project by `scripts/prepare-android.mjs` during the GitHub Actions build (`.github/workflows/android.yml`, Node 24, JDK 21, Android API 37). Read these first: `docs/BUILD.md`, `scripts/prepare-android.mjs`, `native/android/NurAdhanPlugin.java.tpl` (a plugin example), `hifz-teacher/native-speech.js`, `hifz-teacher/matcher.js`, `hifz-teacher/script.js` (search `useQuran`, `startListening`, `onresult`).

## 2. The problem
Hifz needs the app to follow a person reciting from memory, word by word, and mark each word correct / uncertain / missed. Today inside the app it uses Android's `SpeechRecognizer` through a bridge (`native-speech.js`). Android stops after every pause, is tuned for conversation not Quran recitation, needs internet on many phones, and cannot be made precise. The in-page browser model (Whisper in WebAssembly, `engine.js`) crashes low-RAM phones and is disabled in the app.

## 3. Goal
A **native, fully offline, always-on** engine specialised for Quran recitation that:
1. never stops listening by itself (no silence timeout, survives pauses, long recitations, short interruptions),
2. understands Quranic Arabic recited from memory, at slow tartil to fast hadr, on cheap phones with phone microphones,
3. reports recognised words in real time (target: first words within ~600 ms of being spoken, updates every ~300 ms),
4. uses ~no battery when nobody is speaking, <150 MB RAM, no network after the one-time model download,
5. plugs into the existing page with **no change to how `script.js` consumes results** (it already consumes the Web Speech `onresult` shape).

## 4. Research decisions already made (do not re-litigate; flag problems in the PR)
- Best open Quran models are small CTC models run with ONNX: `Abdou/quran-asr-tiny` on Hugging Face (**MIT**, 16M params, **19 MB int8**, Hafs and Warsh, benchmark overall WER ~7%, studio audio ~1.8% WER, phone recordings ~18% WER without any language help). Files: `model.int8.onnx`, `tokens.txt`, `spelling.json`. Input `x` `[N,T,80]` + `x_lens`; output `log_probs` `[N,T',V]`, `log_probs_len`; `subsampling_factor` 4; vocab 31 incl. blank; 16 kHz mono; **80-dim Kaldi-compatible log-mel fbank, 25 ms window / 10 ms shift** (read the model card and `code/quran_asr/features.py`). Output is bare Uthmani-rasm letters without diacritics, with a word-separator token.
- The very best streaming model (`Quran-Lab/zipformer_p-arabic-v3`, WER ~3.5%) is under a **non-commercial licence (NPL-1.2)**. The app has a paid tier, so **do not ship it by default**. Design the engine so the model is a swappable asset described by a small JSON manifest (name, url, sha256, size, license, featureConfig, tokens, kind: `offline-ctc` | `streaming-ctc`) so it can be added later.
- Do not use Whisper (too heavy, hallucinates, not streaming).
- Use **`com.microsoft.onnxruntime:onnxruntime-android`** (Maven Central) with its **Java API**, and implement Kaldi fbank + CTC decoding in plain Java. Reason: full control of log-probabilities (needed for alignment below), no JNI/Kotlin build changes, small. (If you find sherpa-onnx is far simpler and compiles under our CI, propose it in the PR with evidence, but ORT+Java is the default.)

## 4b. Licence/ethics constraints
Model weights are MIT; some training data has its own terms (EveryAyah, Tarteel tlog CC-BY-4.0). Put credits in `docs/CREDITS.md`. No audio leaves the phone. No analytics. No hidden network calls except the model download from the manifest URL.

## 5. Architecture (build this)
```
Mic (AudioRecord, VOICE_RECOGNITION, 16k mono, no AGC/NS/AEC if the device allows)
  -> ring buffer (last 12 s, float PCM)
  -> VAD gate (energy + hysteresis, ~30 ms frames; keep listening forever, decode only while speech or 400 ms after)
  -> every HOP (~300 ms) while speech: take the last WINDOW (6-8 s, grows from 0 up to 8 s, then slides)
  -> Kaldi fbank (Java, parity-tested) -> ONNX Runtime int8 (2 threads, NNAPI/XNNPACK off unless faster) -> log_probs
  -> CTC greedy decode (+ optional prefix beam of width 4) -> letters + per-token frame times
  -> hypothesis stabiliser (LocalAgreement-2: a word is "committed" when two consecutive hypotheses agree on it)
  -> events to JS: partial (uncommitted tail), final (committed words with start/end/confidence)
```
Requirements per block:
- **Capture:** a foreground service of type `microphone` is NOT required while the app is visible; do implement `NurRecognizer` so it can run while the screen is on. Handle audio focus loss/gain and `AudioRecord` errors by re-opening within 200 ms (never end the session unless the page calls stop). Expose an audio **level** event (0..1, ~10 Hz).
- **VAD:** simple, tunable, no extra model. Must not cut the start of a word (use 250 ms pre-roll) and must tolerate long madd (elongation) sounds.
- **fbank:** exact Kaldi defaults used by the model (povey window, pre-emphasis 0.97, dither 0, remove DC, snip_edges false/true as in the model's `features.py`, low_freq 20, high_freq -400, log energy floor). Provide a **parity test** against reference vectors produced with `torchaudio.compliance.kaldi.fbank` or `kaldi-native-fbank` for at least 5 wav files; max abs diff < 1e-3.
- **Decoding:** CTC collapse, blank removal, map tokens with `tokens.txt`, split words on the separator. Return per-word `startMs`, `endMs`, `confidence` (mean posterior of the chosen tokens).
- **Stabiliser:** committed words never change; the uncommitted tail may. Handle the person repeating an ayah (new words matching earlier text must not corrupt committed text).
- **Performance budget (mid-range Helio G-class phone):** one decode of an 8 s window < 120 ms; total CPU while speaking < 25% of one big core; idle (silence) < 3%. Provide a timing log behind a debug flag.

## 6. Reference-aware tracking (this is what makes it better than a dictation engine)
Hifz knows which Surah/ayahs are expected. Implement in **JavaScript** (`hifz-teacher/quran-tracker.js`, a pure module with no DOM access, unit-testable in Node) a tracker that takes (a) the expected words (Uthmani text from the `quran-uthmani` edition, normalised to the model's letter set with a skeleton comparison that ignores alef/waw/ha spelling differences, like `matcher.js` does) and (b) the stream of committed + partial words, and outputs for each expected word: `pending | matched | uncertain | missed`, plus `cursor` index. Rules:
- Match with edit distance on letters, not exact string equality (threshold depends on word length); a word is `uncertain` when similarity is borderline or confidence is low.
- Detect **skipped words/ayahs** (jump ahead) and **restarts** (person goes back); allow the cursor to move back when the same words reappear.
- Never mark a word `missed` until the person has clearly moved past it or paused for > ~2.5 s after a later word matched.
- Tolerate insertions (isti'adha, basmalah, filler like "ah").
- Reuse/extend `hifz-teacher/matcher.js` if it fits; otherwise replace behind the same call sites. Keep Google/Android recogniser mode working unchanged.
Phase 2 (only after phase 1 works, separate PR): use the CTC log-probabilities to do **forced alignment** of the expected next words (Viterbi over the reference letters) to produce per-word confidence even when greedy decoding is wrong. Expose a native method `alignExpected(words[])`.

## 7. Native plugin and JS contract
Create Capacitor plugin **`NurRecognizer`** (templates `NurRecognizerPlugin.java.tpl` + helper classes, registered in `MainActivity.java.tpl`, copied by `scripts/prepare-android.mjs`):
- `getEngineStatus()` -> `{ installed, modelName, modelVersion, sizeBytes, abi, ramMb, supported }`
- `downloadModel({ manifestUrl })` -> progress events `downloadProgress {received,total}`; resumable; verifies SHA-256; stores in `filesDir/models/<name>/`; deletes partial files on failure; works over mobile data only if `allowMobile: true`.
- `deleteModel()`
- `start({ expectedWords?: string[], lang: "ar" })`, `stop()`, `pause()`/`resume()` (keeps the mic but ignores audio), `setExpected(words)`.
- events: `partial {text, words:[{w,startMs,endMs,conf}]}`, `final {words:[...]}`, `level {value}`, `state {listening|paused|stopped|error, reason}`, `downloadProgress`.
- Keep processing off the main thread; all calls non-blocking; never throw across the bridge.
JS side: `hifz-teacher/native-quran-engine.js`: a class with the same surface as `NativeRecognition` in `native-speech.js` (properties `lang, continuous, interimResults`; methods `start/stop/abort`; handlers `onstart, onresult, onerror, onend`), emitting Web-Speech-shaped results (`event.resultIndex`, `event.results[i][0].transcript`, `isFinal`) so `script.js` needs minimal edits. Add an **Engine** selector in Settings (native app only; the row `#engineMode` is currently hidden by `platform.js`): *Android speech* (default until the model is installed) / *Quran engine (offline)*. Show model size, a Download button with progress, a Delete button, and a one-line description. If the model is missing, the device is unsupported (32-bit only, < 3 GB RAM, ORT init failure), or the engine errors twice in a row, **fall back to Android speech automatically** with a visible, calm message.

## 8. Tests and CI (required)
1. **JVM unit tests** (JUnit 5, run with Gradle or plain `javac` in a CI job, no Android SDK needed): fbank parity, CTC decode, VAD, stabiliser.
2. **Node tests** (`node --test`) for `quran-tracker.js` with scripted word streams: correct recitation, skipped word, repeated ayah, restart, long pause, noisy extra words.
3. **WER harness** in `engine-tests/` (desktop JVM using `onnxruntime` Java + the same fbank/decoder classes): download ~40 ayahs from everyayah.com by 3 reciters, plus the same clips re-encoded with simulated phone conditions (8 kHz-16 kHz bandwidth limit, noise at 15 dB SNR, speed 0.9/1.2). Print WER/CER. Add a GitHub Actions workflow `engine-test.yml` that runs all of the above on every PR and fails if studio WER > 4% or phone-simulated WER > 15%.
4. The Android build workflow must still pass (`npm run android:prepare` + Gradle). If you add a Gradle dependency, patch it in `scripts/prepare-android.mjs` (the generated `android/` folder is not committed). Compile-check your Java against Android API 34 stubs before opening the PR; say how you did it.
5. You cannot run the app on a phone. List clearly what is **untested on device**, and provide a debug screen (hidden, long-press the Settings title) showing live: level, partial text, committed words, decode time per hop, RAM, model state.

## 9. Do not
- Do not change prayer, adhan, media, permissions, or build-signing code. Do not delete existing recognisers. Do not push to `main`. Do not add analytics or any network call except the manifest model download. Do not bundle the 19 MB model into the APK (download on demand, but allow a later `assets/` option). Do not claim accuracy numbers you did not measure.

## 10. Deliverables checklist for the PR description
- What was built, file list, how to run the tests, measured WER/CER and timing numbers, known limits, what is untested on device, and a short **user-facing text** for the Settings row.
- Follow-ups you recommend (phase 2 forced alignment, streaming model swap, riwayat support, tajweed-aware phoneme model).
