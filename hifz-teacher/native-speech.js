"use strict";
/* Native speech bridge. Android's WebView has no Web Speech API, so inside the real app we give the Hifz
   page a webkitSpeechRecognition that is backed by Android's own recogniser (via the Capacitor plugin).
   In the browser this file does nothing. */
(function (root) {
  const cap = root.Capacitor;
  if (!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform())) return;
  const P = cap.Plugins && cap.Plugins.SpeechRecognition;
  if (!P) return;

  class NativeRecognition {
    constructor() { this.lang = "ar-SA"; this.continuous = true; this.interimResults = true; this.maxAlternatives = 3; this._on = false; this._last = []; this._subs = []; }
    async start() {
      if (this._on) throw new Error("already started");
      this._on = true; this._last = [];
      try {
        let perm = await P.checkPermissions(); if (perm.speechRecognition !== "granted") perm = await P.requestPermissions();
        if (perm.speechRecognition !== "granted") { this._fail("not-allowed"); return; }
        this._subs.push(await P.addListener("partialResults", d => { this._last = (d && d.matches) || []; this._emit(this._last, false); }));
        this._subs.push(await P.addListener("listeningState", d => { if (d && d.status === "stopped") this._finish(); }));
        await P.start({ language: this.lang, maxResults: Math.max(1, this.maxAlternatives || 3), partialResults: true, popup: false });
        if (this.onstart) this.onstart(); if (this.onaudiostart) this.onaudiostart();
      } catch (e) { this._fail(/permission|denied/i.test(String(e && e.message)) ? "not-allowed" : "audio-capture"); }
    }
    _emit(matches, final) {
      if (!matches.length || !this.onresult) return;
      const alts = matches.map((t, i) => ({ transcript: String(t), confidence: i === 0 ? 0.9 : 0.6 }));
      alts.isFinal = !!final;
      this.onresult({ resultIndex: 0, results: [alts] });
    }
    _cleanup() { this._subs.forEach(s => { try { s.remove(); } catch (_) {} }); this._subs = []; }
    _finish() { if (!this._on) return; this._on = false; this._cleanup(); if (this._last.length) this._emit(this._last, true); if (this.onend) this.onend(); }
    _fail(code) { this._on = false; this._cleanup(); if (this.onerror) this.onerror({ error: code }); if (this.onend) this.onend(); }
    stop() { if (!this._on) return; try { P.stop(); } catch (_) {} setTimeout(() => this._finish(), 400); }
    abort() { if (!this._on) return; try { P.stop(); } catch (_) {} this._on = false; this._cleanup(); if (this.onend) this.onend(); }
  }
  /* The web view ships a speech API that has no service behind it, so replace it with the real one. */
  try { root.webkitSpeechRecognition = NativeRecognition; root.SpeechRecognition = NativeRecognition; } catch (_) {}
})(typeof window !== "undefined" ? window : globalThis);
