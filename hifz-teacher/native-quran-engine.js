"use strict";
/* Offline Quran engine (real app only). Wraps the native NurRecognizer plugin so the Hifz page can use it exactly like
   the browser speech API. The Android speech recogniser stays the default until the model is installed and chosen. */
(function (root) {
  const cap = root.Capacitor;
  if (!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform())) return;
  const P = cap.Plugins && cap.Plugins.NurRecognizer;
  if (!P) return;
  const $ = id => document.getElementById(id);
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const MODE_KEY = "nur-engine-mode", MODEL_KEY = "nur-engine-model";
  let manifest = null, status = { installed: false, supported: true };
  const AndroidCtor = root.NativeRecognition || root.webkitSpeechRecognition || root.SpeechRecognition || null;

  const model = () => manifest && (manifest.models || []).find(m => m.id === ls.get(MODEL_KEY)) || (manifest && manifest.models && manifest.models[0]) || null;
  const pinned = m => !!m && (m.files || []).every(f => /^[0-9a-f]{64}$/i.test(f.sha256 || ""));

  /* ---- Web-Speech-shaped recogniser ---- */
  class NativeQuranRecognition {
    constructor() { this.lang = "ar"; this.continuous = true; this.interimResults = true; this.maxAlternatives = 1; this._want = false; this._subs = []; this._segs = []; this._cur = 0; this._words = []; this._lastFail = 0; }
    async start() {
      if (this._want) throw new Error("already started");
      const m = model(); if (!m) { this._fail("service-not-allowed"); return; }
      this._want = true; this._segs = []; this._cur = 0; this._words = [];
      try {
        this._subs.push(await P.addListener("words", d => this._onWords(d)));
        this._subs.push(await P.addListener("state", d => this._onState(d)));
        this._subs.push(await P.addListener("level", d => { try { document.dispatchEvent(new CustomEvent("nurmiclevel", { detail: d.value })); } catch (_) {} }));
        await P.start({ id: m.id });
        this._speed = setInterval(async () => {
          try {
            const d = await P.getDebug(); let el = document.getElementById("engSpeed");
            if (!el) { const h = document.getElementById("heardText"); if (!h) return; el = document.createElement("small"); el.id = "engSpeed"; h.insertAdjacentElement("afterend", el); }
            el.textContent = d.running ? "ENGINE " + d.lastDecodeMs + " ms per update" : "";
          } catch (_) {}
        }, 1000);
        if (this.onstart) this.onstart(); if (this.onaudiostart) this.onaudiostart();
      } catch (e) {
        const msg = String((e && (e.code || e.message)) || e);
        this._fail(/permission/.test(msg) ? "not-allowed" : /not_installed/.test(msg) ? "service-not-allowed" : "audio-capture");
      }
    }
    _put(text, final) {
      if (!text) return;
      const alt = [{ transcript: text, confidence: 0.9 }]; alt.isFinal = !!final;
      this._segs[this._cur] = alt;
      if (this.onresult) this.onresult({ resultIndex: this._cur, results: this._segs });
    }
    /* Each batch of words that has settled becomes its own final result straight away (so a wrong or missing word turns red
       within a fraction of a second), and the words still being decoded are sent as one live interim result. */
    _onWords(d) {
      if (!this._want || !d) return;
      const done = (d.committed || []).map(w => w.w).join(" ");
      if (done) { this._put(done, true); this._cur++; }
      const tail = (d.pending || []).map(w => w.w).join(" ");
      if (tail) this._put(tail, false);
    }
    _onState(d) {
      if (!d || !this._want) return;
      if (d.state === "error") this._fail(/microphone/.test(d.reason) ? "audio-capture" : "service-not-allowed");
    }
    _cleanup() { clearInterval(this._speed); const e = document.getElementById("engSpeed"); if (e) e.textContent = ""; this._subs.forEach(s => { try { s.remove(); } catch (_) {} }); this._subs = []; }
    _fail(code) { this._want = false; this._cleanup(); try { P.stop(); } catch (_) {} document.dispatchEvent(new CustomEvent("nurengineerror", { detail: code })); if (this.onerror) this.onerror({ error: code }); if (this.onend) this.onend(); }
    stop() { if (!this._want) return; this._want = false; try { P.stop(); } catch (_) {} this._cleanup(); if (this.onend) setTimeout(() => this.onend(), 150); }
    abort() { this.stop(); }
  }

  /* ---- which engine the Hifz page gets ---- */
  const active = () => ls.get(MODE_KEY) === "quran" && status.installed && status.supported && pinned(model());
  function applyMode() {
    try {
      if (active()) { root.SpeechRecognition = NativeQuranRecognition; root.webkitSpeechRecognition = NativeQuranRecognition; }
      else if (AndroidCtor) { root.SpeechRecognition = AndroidCtor; root.webkitSpeechRecognition = AndroidCtor; }
    } catch (_) {}
  }
  /* two failures in a row -> go back to Android speech and say so */
  let fails = 0;
  document.addEventListener("nurengineerror", () => {
    if (++fails >= 2) { ls.set(MODE_KEY, "android"); applyMode(); renderUi("The Quran engine stopped twice, so the app switched back to Android speech."); fails = 0; }
  });

  async function refresh() {
    const m = model();
    try { status = Object.assign({ installed: false, supported: true }, await P.getEngineStatus({ id: m ? m.id : "" })); } catch (_) {}
    applyMode(); return status;
  }
  async function loadManifest() { try { const r = await fetch("./engine-manifest.json", { cache: "no-cache" }); if (r.ok) manifest = await r.json(); } catch (_) {} }

  async function download(onProgress) {
    const m = model(); if (!m) throw new Error("no model");
    if (!pinned(m)) throw new Error("This engine is not verified yet, so it cannot be installed.");
    const sub = await P.addListener("downloadProgress", d => onProgress && onProgress(d));
    try { await P.downloadModel({ manifest: m, allowMobile: false }); } finally { try { sub.remove(); } catch (_) {} }
    ls.set(MODEL_KEY, m.id); await refresh();
  }
  async function remove() { const m = model(); if (m) await P.deleteModel({ id: m.id }); ls.set(MODE_KEY, "android"); await refresh(); }

  /* ---- Settings UI ---- */
  let ui = null;
  function renderUi(note) {
    if (!ui) return;
    const m = model(), on = active();
    ui.select.value = on ? "quran" : "android"; if (ui.model && m) ui.model.value = m.id;
    ui.select.disabled = !(status.installed && status.supported && pinned(m));
    let line;
    if (!status.supported) line = "Not available on this phone (needs a 64-bit processor).";
    else if (!m) line = "Engine list unavailable. Check your connection.";
    else if (!pinned(m)) line = "Not available yet: this engine is still being verified.";
    else if (status.installed) line = on ? "Active. Works offline." : "Installed (" + m.sizeMb + " MB). Choose it above to use it.";
    else line = "Download " + m.sizeMb + " MB once. It then works without internet and recognises Quran recitation more accurately.";
    ui.status.textContent = note || line;
    ui.dl.hidden = !(m && pinned(m) && status.supported && !status.installed);
    ui.rm.hidden = !status.installed;
  }
  async function buildUi() {
    const anchor = $("permGroup"); if (!anchor || $("engineGroup")) return;
    const g = document.createElement("div"); g.className = "group"; g.id = "engineGroup";
    g.innerHTML = '<label class="row"><span>Recognition engine<small id="engineStatus">Checking\u2026</small></span><select id="engineSelect"><option value="android">Android speech</option><option value="quran">Quran engine (offline)</option></select></label>' +
      '<label class="row"><span>Engine size<small>Lite is the fastest. Standard is more accurate.</small></span><select id="engineModel"></select></label>' +
      '<button class="row" id="engineDownload" type="button" hidden><span>Download the Quran engine</span></button>' +
      '<button class="row" id="engineDelete" type="button" hidden><span>Remove the Quran engine</span></button>';
    anchor.before(g);
    ui = { select: $("engineSelect"), status: $("engineStatus"), dl: $("engineDownload"), rm: $("engineDelete"), model: $("engineModel") };
    (manifest.models || []).forEach(mm => { const o = document.createElement("option"); o.value = mm.id; o.textContent = (mm.id.indexOf("tiny") >= 0 ? "Lite" : "Standard") + " (" + mm.sizeMb + " MB)"; ui.model.append(o); });
    ui.model.value = (model() || {}).id || "";
    ui.model.addEventListener("change", async () => { ls.set(MODEL_KEY, ui.model.value); if (active()) { ls.set(MODE_KEY, "android"); } await refresh(); renderUi(); });
    ui.select.addEventListener("change", () => { ls.set(MODE_KEY, ui.select.value); applyMode(); renderUi(); });
    ui.dl.addEventListener("click", async () => {
      ui.dl.disabled = true;
      try { await download(d => { const pct = d.total ? Math.round(100 * d.received / d.total) : 0; ui.status.textContent = "Downloading\u2026 " + pct + "%"; }); ls.set(MODE_KEY, "quran"); applyMode(); renderUi(); }
      catch (e) { const code = String((e && (e.code || e.message)) || e); renderUi(/mobile_data/.test(code) ? "Connect to Wi-Fi to download it." : /hash_mismatch/.test(code) ? "The download failed its safety check and was discarded." : /storage/.test(code) ? "Not enough free space." : /no_hash/.test(code) ? "This engine is not verified yet." : "Download failed. Please try again."); }
      ui.dl.disabled = false;
    });
    ui.rm.addEventListener("click", () => { const go = async () => { await remove(); renderUi(); }; if (root.confirmAction) root.confirmAction("Remove the Quran engine?", "You can download it again later.", "Remove", go); else go(); });
    renderUi();
  }
  async function init() { await loadManifest(); await refresh(); await buildUi(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  root.NurQuranEngine = { active, refresh, download, remove, Recognition: NativeQuranRecognition };
})(typeof window !== "undefined" ? window : globalThis);
