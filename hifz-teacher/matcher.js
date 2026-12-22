"use strict";
/* Hifz Teacher — tolerant Arabic word matcher.
   Pure functions only (no DOM) so it can be unit-tested in Node.

   Why this exists: the browser's speech service (Google) writes Arabic in
   ordinary spelling ("العالمين", "كتاب"), while the Uthmani Quran text uses
   dagger-alef spelling ("ٱلْعَـٰلَمِينَ", "كِتَـٰبُ"). Comparing them naively makes
   correct recitation look wrong. This module compares words on three levels
   (exact spelling, consonant skeleton, sound-alike key) and aligns a heard
   phrase against the Quran words even when the service drops, adds or
   mishears a word. */
(function (root) {
  function norm(s) {
    return String(s == null ? "" : s)
      .replace(/[\u0670\u0671]/g, "\u0627")           /* dagger alef / alef wasla -> alef */
      .normalize("NFKD")
      .replace(/[\u0640\u06D6-\u06ED\u08D3-\u08FF]/g, "") /* tatweel + small Quran marks */
      .replace(/\p{M}/gu, "")                           /* harakat, shadda, etc. */
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ى/g, "ي")
      .replace(/ک/g, "ك").replace(/[یې]/g, "ي").replace(/[ہھە]/g, "ه")
      .replace(/[^\u0621-\u063A\u0641-\u064A\s]/g, " ")  /* keep Arabic letters only */
      .replace(/\s+/g, " ").trim();
  }
  /* Consonant skeleton: ignore alef/hamza and ta-marbuta vs ha, so spelling
     differences between Uthmani and everyday Arabic do not matter. */
  function skeleton(n) {
    const s = n.replace(/ة/g, "ه").replace(/[اء]/g, "");
    return s || n;
  }
  /* Sound-alike key: letters the speech service often swaps for non-native
     or unclear pronunciation. */
  const PH = { "ث": "س", "ص": "س", "ذ": "ز", "ظ": "ز", "ض": "د", "ط": "ت", "ق": "ك", "ح": "ه", "غ": "خ" };
  function phonetic(sk) { return sk.replace(/[ثصذظضطقحغ]/g, c => PH[c]); }
  function prep(text) { const n = norm(text), sk = skeleton(n); return { n, sk, ph: phonetic(sk) }; }
  function prepWord(text) { const p = prep(text); p.text = text; p.optional = false; return p; }
  function prepToken(raw) { const p = prep(raw); p.raw = raw; return p; }
  function tokenize(t) { const n = norm(t); return n ? n.split(" ") : []; }

  function lev(a, b, max) {
    if (a === b) return 0;
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    let prev = new Array(lb + 1);
    for (let j = 0; j <= lb; j++) prev[j] = j;
    for (let i = 1; i <= la; i++) {
      const cur = [i]; let min = i;
      for (let j = 1; j <= lb; j++) {
        const v = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
        cur[j] = v; if (v < min) min = v;
      }
      if (min > max) return max + 1;
      prev = cur;
    }
    return prev[lb];
  }

  /* 2 = same word, 1 = close (needs a look), 0 = different. */
  function wordLevel(h, t, mode) {
    if (h.n === t.n || h.sk === t.sk) return 2;
    if (h.ph === t.ph && h.sk.length >= 2) return mode === "lenient" ? 2 : (mode === "strict" ? 0 : 1);
    const L = Math.min(h.sk.length, t.sk.length);
    if (mode === "strict") return (L >= 4 && lev(h.sk, t.sk, 1) <= 1) ? 1 : 0;
    if (L >= 3 && lev(h.ph, t.ph, 1) <= 1) return 1;
    if (L >= 6 && lev(h.ph, t.ph, 2) <= 2) return 1;
    if (mode === "lenient" && L >= 5 && lev(h.ph, t.ph, 2) <= 2) return 1;
    return 0;
  }

  /* Align heard tokens (strings) against Quran words (from prepWord) starting
     near `cursor`. Returns matched/tentative/missing/unexpected word info and
     the new end position. */
  function align(rawTokens, words, cursor, mode) {
    mode = mode || "balanced";
    const tokens = rawTokens.map(prepToken);
    const empty = { matched: [], tentative: [], missing: [], substituted: [], unexpected: [], end: cursor, score: 0, shift: 0, repeat: false, leftover: tokens.length };
    if (!tokens.length || cursor >= words.length) return empty;

    const memo = new Map();
    const lvl = (ti, wj) => {
      if (ti < 0 || wj < 0 || ti >= tokens.length || wj >= words.length) return 0;
      const k = ti * 65536 + wj; let v = memo.get(k);
      if (v === undefined) { v = wordLevel(tokens[ti], words[wj], mode); memo.set(k, v); }
      return v;
    };

    function run(t0, j0) {
      const r = { matched: [], tentative: [], missing: [], substituted: [], unexpected: [], end: j0 };
      let i = t0, j = j0, guard = 0;
      while (i < tokens.length && j < words.length && guard++ < tokens.length * 4 + 40) {
        const q = lvl(i, j);
        if (q) { r.matched.push({ index: j, heard: tokens[i].raw, quality: q }); if (q === 1) r.tentative.push(j); i++; j++; continue; }
        let handled = false;
        /* several heard tokens glued together form one Quran word */
        let g = tokens[i].sk;
        for (let c = 1; c <= 2 && i + c < tokens.length; c++) {
          g += tokens[i + c].sk;
          const w = words[j], exact = g === w.sk;
          if (exact || (mode !== "strict" && g.length >= 3 && phonetic(g) === w.ph)) {
            r.matched.push({ index: j, heard: tokens.slice(i, i + c + 1).map(x => x.raw).join(""), quality: exact ? 2 : 1 });
            if (!exact) r.tentative.push(j);
            i += c + 1; j++; handled = true; break;
          }
        }
        if (handled) continue;
        /* one heard token covers several Quran words */
        let gw = words[j].sk;
        for (let c = 1; c <= 2 && j + c < words.length; c++) {
          gw += words[j + c].sk;
          if (gw.length >= 3 && gw === tokens[i].sk) {
            for (let k = 0; k <= c; k++) r.matched.push({ index: j + k, heard: tokens[i].raw, quality: 2 });
            i++; j += c + 1; handled = true; break;
          }
        }
        if (handled) continue;
        /* resync: the service mis-heard, dropped or added a word */
        for (let tot = 1; tot <= 5 && !handled; tot++) {
          for (let dt = 0; dt <= 2 && dt <= tot; dt++) {
            const dj = tot - dt; if (dj > 4) continue;
            const ti = i + dt, wj = j + dj;
            if (lvl(ti, wj) !== 2) continue;
            const last = ti + 1 >= tokens.length;
            const ok = last ? (tokens[ti].sk.length >= 4 || tot <= 1) : lvl(ti + 1, wj + 1) >= 1;
            if (!ok) continue;
            const sub = Math.min(dt, dj);
            for (let k = 0; k < sub; k++) { r.substituted.push(j + k); if (mode === "strict") r.missing.push(j + k); else r.tentative.push(j + k); }
            for (let k = sub; k < dj; k++) if (!words[j + k].optional) r.missing.push(j + k);
            for (let k = sub; k < dt; k++) r.unexpected.push(tokens[i + k].raw);
            i = ti; j = wj; handled = true; break;
          }
        }
        if (!handled) break;
      }
      r.end = j; r.tokensUsed = i;
      return r;
    }
    const score = r => {
      let s = 0;
      for (const m of r.matched) s += m.quality === 2 ? 10 : 5;
      return s - r.missing.length * 4 - r.unexpected.length * 3;
    };
    const strong = r => r.matched.length >= 2 || (r.matched.length === 1 && r.matched[0].quality === 2 && r.matched[0].heard.length >= 5);

    const base = run(0, cursor);
    base.score = score(base); base.shift = 0; base.repeat = false;
    let best = base;

    const offsets = [];
    for (let k = 1; k <= 12; k++) { if (k <= 8) offsets.push(k); offsets.push(-k); }
    offsets.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
    for (const s of offsets) {
      for (let t = 0; t <= 2 && t < tokens.length; t++) {
        const j0 = cursor + s;
        if (j0 < 0 || j0 >= words.length || lvl(t, j0) === 0) continue;
        const r = run(t, j0);
        if (s > 0) for (let k = 0; k < s; k++) if (!words[cursor + k].optional) r.missing.push(cursor + k);
        for (let k = 0; k < t; k++) r.unexpected.push(tokens[k].raw);
        r.score = score(r); r.shift = s; r.repeat = r.end <= cursor;
        if (!strong(r)) continue;
        const need = best === base ? base.score + (base.matched.length ? 8 : 0) : best.score;
        if (r.score > need && r.score >= 10) best = r;
      }
    }
    best.leftover = tokens.length - (best.tokensUsed || 0);
    return best;
  }

  /* Where in the Surah does this heard phrase start? Used for rolling audio windows,
     where the phrase can begin anywhere near the current position. */

  /* Live letter feedback for the word being recited. Aligns the consonants heard so far with the expected word and returns
     what to SHOW: letters that were said right keep their printed form (with vowel marks), a letter that was said wrong is
     replaced by the letter that was actually heard, a letter that was left out stays but is struck through, and an extra
     heard letter is added in place. Silent groups (alef, hamza, tatweel) follow the letter before them. */
  function liveLetters(heardWord, wordText) {
    const clusters = String(wordText || "").match(/\P{M}\p{M}*/gu) || [];
    const cons = s => norm(s).replace(/ة/g, "ه").replace(/[اء]/g, "");   /* consonants only */
    const E = [];
    clusters.forEach((c, i) => { for (const ch of cons(c)) E.push({ ch, cluster: i }); });
    const H = Array.from(cons(heardWord || ""));
    const n = H.length, mm = E.length;
    const D = Array.from({ length: n + 1 }, () => new Array(mm + 1).fill(0));
    for (let i = 0; i <= n; i++) D[i][0] = i;
    for (let j = 0; j <= mm; j++) D[0][j] = j;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= mm; j++)
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (H[i - 1] === E[j - 1].ch ? 0 : 1));
    let bj = 0, bc = Infinity;                      /* free end: the person may not have finished the word */
    for (let j = 0; j <= mm; j++) { const c = D[n][j] + 0.001 * Math.abs(j - n); if (c < bc) { bc = c; bj = j; } }
    const ops = []; let i = n, j = bj;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (H[i - 1] === E[j - 1].ch ? 0 : 1)) { ops.push({ t: H[i - 1] === E[j - 1].ch ? "match" : "sub", hi: i - 1, ej: j - 1 }); i--; j--; }
      else if (j > 0 && D[i][j] === D[i][j - 1] + 1) { ops.push({ t: "del", ej: j - 1 }); j--; }
      else { ops.push({ t: "ins", hi: i - 1 }); i--; }
    }
    ops.reverse();
    const display = [], seen = new Array(clusters.length).fill(false);
    let nextC = 0, prevState = "pend", wrong = 0;
    const hasLetter = clusters.map(c => cons(c).length > 0);
    const flushSilent = upto => {
      while (nextC < upto) {
        if (!seen[nextC]) {
          /* a group with its own letter that was not reached yet is pending; a silent group follows the letter before it */
          const s = hasLetter[nextC] ? "pend" : (prevState === "ok" ? "ok" : "pend");
          display.push({ t: clusters[nextC], s, c: nextC });
          if (hasLetter[nextC]) prevState = "pend";
        }
        nextC++;
      }
    };
    for (const op of ops) {
      if (op.t === "ins") { display.push({ t: H[op.hi], s: "extra" }); wrong++; prevState = "bad"; continue; }
      const c = E[op.ej].cluster;
      if (seen[c]) {                                 /* second consonant of the same printed group */
        display.push({ t: op.t === "sub" ? H[op.hi] : E[op.ej].ch, s: op.t === "match" ? "ok" : op.t === "del" ? "miss" : "bad" });
        if (op.t !== "match") wrong++; continue;
      }
      flushSilent(c); seen[c] = true; nextC = c + 1;
      if (op.t === "match") { display.push({ t: clusters[c], s: "ok", c }); prevState = "ok"; }
      else if (op.t === "sub") { display.push({ t: H[op.hi], s: "bad", c }); prevState = "bad"; wrong++; }
      else { display.push({ t: clusters[c], s: "miss", c }); prevState = "miss"; wrong++; }
    }
    flushSilent(clusters.length);
    /* per printed group state, for callers that only need colours */
    const states = clusters.map((_, c) => { const it = display.find(d => d.c === c); return it ? (it.s === "miss" ? "bad" : it.s) : "pend"; });
    return { clusters, states, display, matched: bj, total: mm, wrong };
  }
  function locate(rawTokens, words, cursor, mode) {
    mode = mode || "balanced";
    const tokens = rawTokens.slice(0, 6).map(prepToken);
    if (!tokens.length) return cursor;
    let best = cursor, bestScore = 0;
    const lo = Math.max(0, cursor - 70), hi = Math.min(words.length - 1, cursor + 40);
    for (let p = lo; p <= hi; p++) {
      for (let t = 0; t < Math.min(3, tokens.length); t++) {
        let run = 0;
        while (t + run < tokens.length && p + run < words.length && run < 4 && wordLevel(tokens[t + run], words[p + run], mode) === 2) run++;
        const score = run * 10 - t * 4 - Math.abs(p - cursor) * 0.02;
        if (run >= 2 && score > bestScore) { bestScore = score; best = Math.max(0, p - t); }
      }
    }
    return best;
  }

  const api = { liveLetters, norm, skeleton, phonetic, prepWord, tokenize, wordLevel, align, locate };
  if (typeof module === "object" && module.exports) module.exports = api; else root.HifzMatcher = api;
})(typeof window !== "undefined" ? window : globalThis);
