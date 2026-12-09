/* Hifz Teacher — Quran engine (beta).
   On-device speech recognition with a Qur'an-tuned Whisper model, run in the
   browser through transformers.js. No microphone beep, no speech server, and
   nothing is recorded or uploaded. The model downloads once and is cached. */
const TF_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1";
const MODEL = "iqbalaesthetic/Basira"; /* tarteel-ai/whisper-base-ar-quran, ONNX */
const RATE = 16000, MAX_SECONDS = 8;
let modelPromise = null;

async function pickRuntime() {
  try {
    if (navigator.gpu) {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) return { device: "webgpu", dtype: adapter.features.has("shader-f16") ? "fp16" : "q4" };
    }
  } catch (_) {}
  return { device: "wasm", dtype: "q8" };
}

/* Prefer a Worker (smooth UI). Falls back to the main thread if it can't start. */
function workerModel(onProgress) {
  return new Promise((resolve, reject) => {
    let w; try { w = new Worker(new URL("./engine-worker.js", import.meta.url), { type: "module" }); } catch (e) { reject(e); return; }
    let nextId = 1; const waits = new Map(); let settled = false;
    const fail = e => { if (!settled) { settled = true; try { w.terminate(); } catch (_) {} reject(e); } };
    w.onmessage = ev => {
      const m = ev.data || {};
      if (m.type === "progress") onProgress && onProgress(m.pct);
      else if (m.type === "ready" && !settled) {
        settled = true;
        const call = audio => new Promise((res, rej) => { const id = nextId++; waits.set(id, { res, rej }); const a = audio.slice(); w.postMessage({ type: "run", id, audio: a }, [a.buffer]); });
        resolve(call);
      } else if (m.type === "text") { const p = waits.get(m.id); if (p) { waits.delete(m.id); p.res({ text: m.text }); } }
      else if (m.type === "error") { const p = waits.get(m.id); if (p) { waits.delete(m.id); p.rej(new Error(m.message)); } else fail(new Error(m.message)); }
    };
    w.onerror = ev => fail(new Error((ev && ev.message) || "worker failed"));
    w.postMessage({ type: "load" });
  });
}
export function loadModel(onProgress) {
  if (!modelPromise) {
    modelPromise = workerModel(onProgress).catch(() => loadMainThread(onProgress)).catch(e => { modelPromise = null; throw e; });
  }
  return modelPromise;
}
function loadMainThread(onProgress) {
  return (async () => {
      const tf = await import(TF_URL);
      tf.env.allowLocalModels = false;
      const files = {};
      const progress_callback = p => {
        if (!p || p.status !== "progress" || !p.total) return;
        files[p.file] = { l: p.loaded, t: p.total };
        const all = Object.values(files);
        const loaded = all.reduce((a, f) => a + f.l, 0), total = all.reduce((a, f) => a + f.t, 0);
        if (onProgress && total) onProgress(Math.min(99, Math.round(loaded / total * 100)));
      };
      const first = await pickRuntime();
      try {
        return await tf.pipeline("automatic-speech-recognition", MODEL, { device: first.device, dtype: first.dtype, progress_callback });
      } catch (e) {
        if (first.device === "wasm") throw e;
        return await tf.pipeline("automatic-speech-recognition", MODEL, { device: "wasm", dtype: "q8", progress_callback });
      }
  })();
}

/* h: { onText(text), onStatus(text), onReady(), onError(error) } — returns { stop() } */
export function start(h) {
  const st = { stopped: false, cleanup: null };
  (async () => {
    h.onStatus && h.onStatus("Loading Quran engine…");
    const asr = await loadModel(pct => h.onStatus && h.onStatus("Downloading Quran engine… " + pct + "%"));
    if (st.stopped) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: RATE });
    let timer = 0;
    st.cleanup = () => { clearInterval(timer); try { stream.getTracks().forEach(t => t.stop()); } catch (_) {} try { ctx.close(); } catch (_) {} };
    if (st.stopped) { st.cleanup(); return; }

    let buf = new Float32Array(0), voiced = false, lastVoice = 0, pending = 0, noise = 0.004, busy = false;
    const onChunk = chunk => {
      let sum = 0; for (let i = 0; i < chunk.length; i++) sum += chunk[i] * chunk[i];
      const rms = Math.sqrt(sum / chunk.length);
      const loud = rms > Math.max(0.012, noise * 2.6);
      if (loud) { voiced = true; lastVoice = Date.now(); pending += chunk.length; } else noise = noise * 0.97 + rms * 0.03;
      const merged = new Float32Array(Math.min(buf.length + chunk.length, RATE * MAX_SECONDS));
      const keep = merged.length - chunk.length;
      merged.set(buf.subarray(buf.length - keep), 0); merged.set(chunk, keep);
      buf = merged;
    };
    const code = "class Cap extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('cap',Cap)";
    const url = URL.createObjectURL(new Blob([code], { type: "application/javascript" }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(ctx, "cap"), mute = ctx.createGain();
    mute.gain.value = 0;
    node.port.onmessage = e => onChunk(e.data);
    ctx.createMediaStreamSource(stream).connect(node); node.connect(mute); mute.connect(ctx.destination);
    h.onReady && h.onReady();

    let fails = 0;
    const run = async () => {
      busy = true;
      const silentFor = Date.now() - lastVoice, audio = buf.slice();
      pending = 0;
      try {
        let out;
        /* Qur'an-tuned checkpoints often reject a language/task hint, so try without it first. */
        try { out = await asr(audio, { max_new_tokens: 128 }); }
        catch (e1) { out = await asr(audio, { max_new_tokens: 128, language: "arabic", task: "transcribe" }); }
        fails = 0;
        const text = ((Array.isArray(out) ? out[0] : out) || {}).text || "";
        if (!st.stopped && text.trim()) h.onText(text.trim());
      } catch (e) {
        fails++;
        console.warn("Quran engine inference failed", e);
        const msg = String((e && e.message) || e).slice(0, 90);
        if (!st.stopped) { if (fails >= 3) h.onError && h.onError(new Error(msg)); else h.onStatus && h.onStatus("Quran engine error: " + msg); }
      }
      if (silentFor > 1300) { voiced = false; buf = new Float32Array(0); }
      busy = false;
    };
    timer = setInterval(() => {
      if (busy || st.stopped || !voiced) return;
      const newSeconds = pending / RATE, silentFor = Date.now() - lastVoice;
      if (newSeconds < 0.8 && silentFor < 450) return; /* wait for more speech, or a pause */
      run();
    }, 600);
  })().catch(e => { if (!st.stopped) h.onError && h.onError(e); });
  return { stop() { st.stopped = true; if (st.cleanup) st.cleanup(); } };
}
