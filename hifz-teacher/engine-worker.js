/* Quran engine worker: runs the speech model off the main thread so the page never stutters
   while it is thinking. engine.js talks to this; if workers or module imports are unavailable
   it falls back to running the model on the main thread. */
const TF_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1";
const MODEL = "iqbalaesthetic/Basira"; /* tarteel-ai/whisper-base-ar-quran, ONNX */
let asr = null, loading = null;

async function pickRuntime(plan) {
  if (plan !== "wasm") {
    try {
      if (self.navigator && navigator.gpu) {
        const adapter = await navigator.gpu.requestAdapter();
        if (adapter) return { device: "webgpu", dtype: adapter.features.has("shader-f16") ? "fp16" : "q4" };
      }
    } catch (_) {}
  }
  return { device: "wasm", dtype: "q8" };
}
let plan = "auto";
async function load() {
  if (asr) return asr;
  if (!loading) loading = (async () => {
    const tf = await import(TF_URL);
    tf.env.allowLocalModels = false;
    const files = {};
    const progress_callback = p => {
      if (!p || p.status !== "progress" || !p.total) return;
      files[p.file] = { l: p.loaded, t: p.total };
      const all = Object.values(files), loaded = all.reduce((a, f) => a + f.l, 0), total = all.reduce((a, f) => a + f.t, 0);
      if (total) postMessage({ type: "progress", pct: Math.min(99, Math.round(loaded / total * 100)) });
    };
    const first = await pickRuntime(plan);
    try { asr = await tf.pipeline("automatic-speech-recognition", MODEL, { device: first.device, dtype: first.dtype, progress_callback }); }
    catch (e) { if (first.device === "wasm") throw e; asr = await tf.pipeline("automatic-speech-recognition", MODEL, { device: "wasm", dtype: "q8", progress_callback }); }
    return asr;
  })().catch(e => { loading = null; throw e; });
  return loading;
}
self.onmessage = async e => {
  const m = e.data || {};
  try {
    if (m.type === "load") { plan = m.plan || "auto"; await load(); postMessage({ type: "ready" }); }
    else if (m.type === "run") {
      const model = await load(); let out;
      try { out = await model(m.audio, { max_new_tokens: 96, num_beams: 1, do_sample: false }); }
      catch (_) { out = await model(m.audio, { max_new_tokens: 96, num_beams: 1, do_sample: false, language: "arabic", task: "transcribe" }); }
      postMessage({ type: "text", id: m.id, text: ((Array.isArray(out) ? out[0] : out) || {}).text || "" });
    }
  } catch (err) { postMessage({ type: "error", id: m.id, message: String((err && err.message) || err) }); }
};
