package __PACKAGE__;

import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizerResult;
import com.k2fsa.sherpa.onnx.OfflineStream;
import com.k2fsa.sherpa.onnx.OfflineZipformerCtcModelConfig;
import java.io.File;
import java.util.List;

/**
 * Always-on microphone capture + Quran CTC model. Never stops by itself: it only decodes while someone is
 * speaking, so silence costs almost nothing. All work happens on its own thread.
 */
final class QuranAsrEngine {
    interface Listener {
        void onWords(List<AsrWord> committedNow, List<AsrWord> pending, boolean flushed);
        void onLevel(float level);
        void onState(String state, String reason);
    }

    static final int RATE = 16000;
    static final int HOP_MS = 80;           // decode every ~80 ms while speaking (letters appear as they are said)
    static final float WINDOW_SEC = 8f;     // decode at most the last 8 seconds
    static final float PREROLL_SEC = 0.35f; // keep a little audio from before speech starts
    static final int HANGOVER_MS = 700;     // silence needed to end an utterance

    private final Listener listener;
    private final File modelDir;
    private volatile boolean running = false, paused = false;
    private Thread thread;
    private OfflineRecognizer recognizer;
    private final HypothesisStabilizer stabilizer = new HypothesisStabilizer();

    // ring buffer of the last 30 s of audio, addressed by absolute sample index
    private final float[] ring = new float[RATE * 30];
    private long written = 0;
    // one flag per 20 ms frame: was there real speech energy? Used to throw away "words" that were only noise.
    private final boolean[] voicedRing = new boolean[30 * 50 + 50];
    // debug counters
    volatile long lastDecodeMs = 0, decodes = 0;

    QuranAsrEngine(File modelDir, Listener l) { this.modelDir = modelDir; this.listener = l; }

    boolean isRunning() { return running; }

    synchronized void start() {
        if (running) return;
        running = true; paused = false;
        thread = new Thread(this::loop, "NurQuranAsr");
        thread.start();
    }

    synchronized void stop() {
        running = false;
        Thread t = thread; thread = null;
        if (t != null) { try { t.join(2500); } catch (InterruptedException ignored) { } }
    }

    void setPaused(boolean p) { paused = p; }

    private OfflineRecognizer build() {
        OfflineZipformerCtcModelConfig z = new OfflineZipformerCtcModelConfig();
        z.setModel(new File(modelDir, "model.int8.onnx").getAbsolutePath());
        OfflineModelConfig m = new OfflineModelConfig();
        m.setZipformerCtc(z);
        m.setTokens(new File(modelDir, "tokens.txt").getAbsolutePath());
        m.setNumThreads(2);
        m.setDebug(false);
        m.setProvider("cpu");
        OfflineRecognizerConfig c = new OfflineRecognizerConfig();
        c.setModelConfig(m);
        c.setDecodingMethod("greedy_search");
        return new OfflineRecognizer(null, c);   // null = load from files, not from APK assets
    }

    private AudioRecord openMic() {
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        int size = Math.max(min * 4, RATE * 2 * 2);   // at least 2 s of buffer so a slow decode never overflows it
        AudioRecord r = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size);
        return r.getState() == AudioRecord.STATE_INITIALIZED ? r : null;
    }

    private void loop() {
        try {
            recognizer = build();
        } catch (Throwable t) {
            running = false; listener.onState("error", "model_load_failed: " + t.getMessage()); return;
        }
        AudioRecord mic = openMic();
        if (mic == null) { running = false; release(); listener.onState("error", "microphone_unavailable"); return; }
        try { mic.startRecording(); } catch (Throwable t) { running = false; mic.release(); release(); listener.onState("error", "microphone_unavailable"); return; }
        listener.onState("listening", "");
        stabilizer.reset(); written = 0;

        short[] frame = new short[RATE / 50];           // 20 ms
        float noise = 0.003f;                           // adaptive noise floor
        boolean speaking = false; long silenceMs = 0, sinceDecode = 0, speechStart = 0, levelClock = 0; int voicedRun = 0;
        int failures = 0;

        while (running) {
            int n = mic.read(frame, 0, frame.length);
            if (n <= 0) {
                if (n == AudioRecord.ERROR_DEAD_OBJECT || n == AudioRecord.ERROR_INVALID_OPERATION) {
                    // recorder died (call, other app took the mic): reopen without ending the session
                    try { mic.stop(); mic.release(); } catch (Throwable ignored) { }
                    mic = null;
                    for (int i = 0; i < 10 && running && mic == null; i++) { sleep(300); mic = openMic(); }
                    if (mic == null) { running = false; listener.onState("error", "microphone_lost"); break; }
                    try { mic.startRecording(); } catch (Throwable t) { running = false; listener.onState("error", "microphone_lost"); break; }
                }
                continue;
            }
            double sum = 0;
            for (int i = 0; i < n; i++) { float v = frame[i] / 32768f; ring[(int) ((written + i) % ring.length)] = v; sum += v * v; }
            written += n;
            float rms = (float) Math.sqrt(sum / n);
            if (paused) { speaking = false; sinceDecode = 0; continue; }

            // adaptive noise floor: follow quiet frames slowly, never above speech
            if (rms < noise * 1.5f) noise = noise * 0.98f + rms * 0.02f; else if (!speaking) noise = Math.min(noise * 1.002f, 0.05f);
            boolean voice = rms > Math.max(noise * 4f, 0.015f);
            voicedRing[(int) (((written - n) / 320) % voicedRing.length)] = voice;

            long now = System.currentTimeMillis();
            if (now - levelClock > 100) { listener.onLevel(Math.min(1f, rms * 8f)); levelClock = now; }

            voicedRun = voice ? voicedRun + 1 : 0;
            if (voice) {
                if (!speaking && voicedRun >= 3) { speaking = true; speechStart = Math.max(0, written - n - (long) (PREROLL_SEC * RATE) - 2L * 320); sinceDecode = HOP_MS; }
                if (speaking) silenceMs = 0;
            } else if (speaking) {
                silenceMs += 20;
            }
            if (!speaking) continue;
            sinceDecode += 20;
            boolean ended = silenceMs >= HANGOVER_MS;
            int hop = Math.max(HOP_MS, (int) (lastDecodeMs * 11 / 10) / 20 * 20);   // never decode faster than the phone can keep up
            if (sinceDecode >= hop || ended) {
                sinceDecode = 0;
                try {
                    decode(speechStart, ended);
                    failures = 0;
                } catch (Throwable t) {
                    if (++failures >= 3) { running = false; listener.onState("error", "decode_failed: " + t.getMessage()); break; }
                }
                if (ended) { speaking = false; silenceMs = 0; }
            }
        }
        try { mic.stop(); } catch (Throwable ignored) { }
        try { mic.release(); } catch (Throwable ignored) { }
        release();
        listener.onState("stopped", "");
    }

    private void decode(long speechStart, boolean flush) {
        long end = written;
        long start = Math.max(speechStart, end - (long) (WINDOW_SEC * RATE));
        start = Math.max(start, end - (long) (ring.length - RATE));
        /* Only re-listen to what is not settled yet: start a little before the last committed word. This keeps each
           decode short (about 1-3 s of audio instead of up to 8 s), so feedback is faster and uses less battery. */
        if (!flush && stabilizer.committedEnd() > 0f) {
            long anchor = (long) ((stabilizer.committedEnd() - 0.6f) * RATE);
            if (anchor > start && end - anchor >= RATE / 2) start = anchor;
        }
        int len = (int) (end - start);
        if (len < RATE / 5) return;
        float[] pcm = new float[len];
        for (int i = 0; i < len; i++) pcm[i] = ring[(int) ((start + i) % ring.length)];
        long t0 = System.nanoTime();
        OfflineStream st = recognizer.createStream();
        List<AsrWord> hyp;
        try {
            st.acceptWaveform(pcm, RATE);
            recognizer.decode(st);
            OfflineRecognizerResult r = recognizer.getResult(st);
            hyp = voicedOnly(WordSegmenter.segment(r.getTokens(), r.getTimestamps(), start / (float) RATE, len / (float) RATE));
        } finally { st.release(); }
        lastDecodeMs = (System.nanoTime() - t0) / 1_000_000L; decodes++;
        List<AsrWord> now = stabilizer.update(hyp, flush);
        listener.onWords(now, stabilizer.pending(), flush);
    }

    /** Drops words whose time span is mostly silence/noise: the model can invent letters from background hiss. */
    private List<AsrWord> voicedOnly(List<AsrWord> in) {
        java.util.ArrayList<AsrWord> out = new java.util.ArrayList<>();
        for (AsrWord w : in) {
            int f0 = (int) Math.floor(w.start * 50f), f1 = (int) Math.ceil(w.end * 50f);
            int total = 0, voiced = 0;
            for (int f = f0; f < f1; f++) {
                if (f < 0 || (long) f * 320 >= written || (long) f * 320 < written - ring.length) { voiced++; total++; continue; }
                total++; if (voicedRing[f % voicedRing.length]) voiced++;
            }
            if (total == 0 || voiced * 2 >= total) out.add(w);
        }
        return out;
    }

    private void release() { try { if (recognizer != null) recognizer.release(); } catch (Throwable ignored) { } recognizer = null; }
    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { } }
}
