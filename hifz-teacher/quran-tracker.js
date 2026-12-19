"use strict";
/* Reference-aware Hifz progress tracker. Pure JavaScript; no DOM or network. */
(function (root) {
  const M = (typeof module === "object" && module.exports) ? require("./matcher.js") : root.HifzMatcher;
  if (!M) throw new Error("HifzMatcher must be loaded before QuranTracker");
  const PAUSE_MS = 2500, BACKTRACK = 16, FORWARD = 24;
  const wordText = x => typeof x === "string" ? x : String(x && (x.w || x.word || x.text) || "");
  const confidence = x => { const n = Number(x && (x.conf != null ? x.conf : x.confidence)); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1; };
  function similarity(a, b) {
    const x = M.skeleton(M.norm(a)), y = M.skeleton(M.norm(b));
    if (!x || !y) return 0;
    let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
    for (let i = 1; i <= x.length; i++) {
      const cur = [i];
      for (let j = 1; j <= y.length; j++) cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
      prev = cur;
    }
    return 1 - prev[y.length] / Math.max(x.length, y.length, 1);
  }
  function classify(heard, expected, conf) {
    const level = M.wordLevel(M.prepWord(heard), M.prepWord(expected), "balanced");
    if (level === 2 && conf >= 0.58) return "matched";
    if (level > 0 || similarity(heard, expected) >= 0.62 || conf < 0.58) return "uncertain";
    return "none";
  }
  function createTracker(expectedWords, options) {
    const opts = Object.assign({ pauseMs: PAUSE_MS, backtrack: BACKTRACK, forward: FORWARD }, options || {});
    const expected = (expectedWords || []).map(w => ({ raw: wordText(w), optional: !!(w && typeof w === "object" && w.optional) }));
    const states = expected.map(w => w.optional ? "matched" : "pending");
    const matchedAt = new Array(expected.length).fill(0), skippedAt = new Array(expected.length).fill(0);
    let cursor = 0, lastCommittedAt = 0, lastRestartAt = 0, partial = null;
    function snapshot(now) {
      const t = Number(now) || Date.now();
      for (let i = 0; i < skippedAt.length; i++) if (skippedAt[i] && states[i] === "pending" && t - skippedAt[i] >= opts.pauseMs) states[i] = "missed";
      return { words: expected.map((w, i) => ({ index: i, word: w.raw, status: states[i], ...(matchedAt[i] ? { matchedAt: matchedAt[i] } : {}) })), cursor, partial, lastCommittedAt, lastRestartAt };
    }
    function findIndex(raw, conf) {
      const lo = Math.max(0, cursor - opts.backtrack), hi = Math.min(expected.length - 1, cursor + opts.forward);
      let best = null;
      for (let i = lo; i <= hi; i++) {
        const status = classify(raw, expected[i].raw, conf);
        if (status === "none") continue;
        const exact = M.wordLevel(M.prepWord(raw), M.prepWord(expected[i].raw), "balanced") === 2;
        const score = (exact ? 100 : 60) + (status === "matched" ? 20 : 0) - Math.abs(i - cursor) * 1.5;
        if (!best || score > best.score) best = { index: i, status, score };
      }
      return best;
    }
    function commit(item, now) {
      const raw = wordText(item); if (!raw) return;
      const at = Number(item && item.at) || Number(now) || Date.now(), conf = confidence(item), found = findIndex(raw, conf);
      if (!found) return; // isti'adha, basmalah and filler words are insertions
      const i = found.index;
      if (i < cursor) lastRestartAt = at;
      else if (i > cursor) for (let j = cursor; j < i; j++) if (states[j] === "pending" && !expected[j].optional && !skippedAt[j]) skippedAt[j] = at;
      states[i] = found.status; matchedAt[i] = at; skippedAt[i] = 0; cursor = i + 1; lastCommittedAt = at;
    }
    return {
      push(event) {
        const e = event || {}, now = Number(e.now) || Date.now();
        const incoming = Array.isArray(e.committed) ? e.committed : (Array.isArray(e.words) ? e.words : []);
        incoming.forEach(w => commit(w, now));
        if (e.partial) {
          const raw = wordText(e.partial), found = raw && findIndex(raw, confidence(e.partial));
          partial = found ? { index: found.index, word: expected[found.index].raw, status: "uncertain" } : null;
        } else partial = null;
        return snapshot(now);
      },
      tick(now) { return snapshot(now); },
      reset() {
        for (let i = 0; i < states.length; i++) states[i] = expected[i].optional ? "matched" : "pending";
        matchedAt.fill(0); skippedAt.fill(0); cursor = 0; partial = null; lastCommittedAt = 0; lastRestartAt = 0;
        return snapshot(Date.now());
      },
      get cursor() { return cursor; },
      get expectedWords() { return expected.map(w => w.raw); }
    };
  }
  const api = { createTracker, similarity, PAUSE_MS };
  if (typeof module === "object" && module.exports) module.exports = api; else root.QuranTracker = api;
})(typeof window !== "undefined" ? window : globalThis);
