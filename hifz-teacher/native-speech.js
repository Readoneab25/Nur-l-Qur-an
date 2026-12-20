"use strict";
/* Native speech bridge. Android's web view has a speech API with no service behind it, so inside the real app
   we give the Hifz page a SpeechRecognition backed by Android's own recogniser (via the Capacitor plugin).
   Android stops listening after every pause, so this bridge keeps listening for you: when Android stops, it
   restarts within a fraction of a second and the page sees one unbroken session. In a browser it does nothing. */
(function (root) {
  const cap = root.Capacitor;
  if (!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform())) return;
  const P = cap.Plugins && cap.Plugins.SpeechRecognition;
  if (!P) return;

  class NativeRecognition {
    constructor() {
      this.lang = "ar-SA"; this.continuous = true; this.interimResults = true; this.maxAlternatives = 3;
      this._want = false;      // the page wants us listening
      this._running = false;   // Android recogniser currently running
      this._segs = [];         // results so far, like the real API's growing results list
      this._cur = -1; this._subs = []; this._timer = 0; this._fails = 0; this._lastStart = 0; this._lastEvent = 0; this._dog = 0;
    }
    async start() {
      if (this._want) throw new Error("already started");
      this._want = true; this._segs = []; this._cur = -1; this._fails = 0;
      try {
        let perm = await P.checkPermissions(); if (perm.speechRecognition !== "granted") perm = await P.requestPermissions();
        if (perm.speechRecognition !== "granted") { this._fail("not-allowed"); return; }
        this._subs.push(await P.addListener("partialResults", d => this._partial((d && d.matches) || [])));
        this._subs.push(await P.addListener("listeningState", d => { if (d && d.status === "stopped") this._stopped(); }));
        await this._begin();
        clearInterval(this._dog);
        this._dog = setInterval(() => {
          if (!this._want) return;
          /* a running recogniser that has said nothing for 9 s has probably died silently: restart it */
          if (this._running && Date.now() - this._lastEvent > 9000) {
            try { P.stop(); } catch (_) {}
            this._running = false; this._fails++; this._retry();
          } else if (!this._running && !this._timer) { this._retry(); }
        }, 3000);
        if (this.onstart) this.onstart(); if (this.onaudiostart) this.onaudiostart();
      } catch (e) { this._fail(/permission|denied/i.test(String(e && e.message)) ? "not-allowed" : "audio-capture"); }
    }
    async _begin() {
      if (!this._want || this._running) return;
      this._running = true; this._cur = this._segs.length; this._lastStart = this._lastEvent = Date.now();
      try { await P.start({ language: this.lang, maxResults: Math.max(1, this.maxAlternatives || 3), partialResults: true, popup: false }); }
      catch (e) { this._running = false; this._retry(); }
    }
    _alts(matches, final) {
      const a = matches.map((t, i) => ({ transcript: String(t), confidence: i === 0 ? 0.9 : 0.6 })); a.isFinal = !!final; return a;
    }
    _partial(matches) {
      this._lastEvent = Date.now();
      if (!this._want || !matches.length) return;
      this._fails = 0;
      this._segs[this._cur] = this._alts(matches, false);
      if (this.onresult) this.onresult({ resultIndex: this._cur, results: this._segs });
    }
    _stopped() {
      this._lastEvent = Date.now();
      if (!this._running) return;
      this._running = false;
      const seg = this._segs[this._cur];
      if (seg) { seg.isFinal = true; if (this.onresult) this.onresult({ resultIndex: this._cur, results: this._segs }); this._fails = 0; }
      else this._fails++;                 // Android ended without hearing anything (silence / no match)
      if (!this._want) return;
      if (this.continuous) this._retry(); else { this._want = false; this._cleanup(); if (this.onend) this.onend(); }
    }
    _retry() {
      if (!this._want) return;
      /* never give up while the person has not pressed stop: slow down, and only stop if the permission is gone */
      if (this._fails > 0 && this._fails % 10 === 0) {
        P.checkPermissions().then(p => { if (p.speechRecognition !== "granted") this._fail("not-allowed"); }).catch(() => {});
      }
      /* restart straight away after a real result; back off a little when Android keeps ending on silence */
      const wait = this._fails ? Math.min(1500, 120 + this._fails * 90) : 60;
      clearTimeout(this._timer); this._timer = setTimeout(() => this._begin(), wait);
    }
    _cleanup() { clearTimeout(this._timer); clearInterval(this._dog); this._subs.forEach(s => { try { s.remove(); } catch (_) {} }); this._subs = []; }
    _fail(code) { this._want = false; this._running = false; this._cleanup(); if (this.onerror) this.onerror({ error: code }); if (this.onend) this.onend(); }
    stop() { if (!this._want) return; this._want = false; try { P.stop(); } catch (_) {} setTimeout(() => { this._running = false; this._cleanup(); if (this.onend) this.onend(); }, 250); }
    abort() { if (!this._want) return; this._want = false; try { P.stop(); } catch (_) {} this._running = false; this._cleanup(); if (this.onend) this.onend(); }
  }
  /* the web view ships a speech API that has no service behind it, so replace it with the real one */
  try { root.webkitSpeechRecognition = NativeRecognition; root.SpeechRecognition = NativeRecognition; } catch (_) {}
  root.NativeRecognition = NativeRecognition;
})(typeof window !== "undefined" ? window : globalThis);
