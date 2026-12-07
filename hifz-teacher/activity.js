"use strict";
/* Activity history for the Home page: what you recited, listened to, read and prayed.
   Stored on this device only. */
(function (root) {
  const KEY = "nurquran:activity";
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (_) { return []; } }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-1500))); } catch (_) {} }
  function log(entry) { const list = load(); list.push(Object.assign({ t: Date.now() }, entry)); save(list); try { document.dispatchEvent(new CustomEvent("activity")); } catch (_) {} }
  function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function range(kind, now) {
    now = now || Date.now();
    const list = load(), today = startOfDay(now);
    if (kind === "today") return list.filter(e => e.t >= today);
    if (kind === "week") return list.filter(e => e.t >= today - 6 * 86400000);
    return list;
  }
  function summary(list) {
    const s = { hifzSecs: 0, hifzWords: 0, listenSecs: 0, reads: 0, dhikr: 0, prayers: 0 };
    for (const e of list) {
      if (e.type === "hifz") { s.hifzSecs += e.secs || 0; s.hifzWords += e.words || 0; }
      else if (e.type === "listen") s.listenSecs += e.secs || 0;
      else if (e.type === "read") s.reads++;
      else if (e.type === "dhikr") s.dhikr += e.count || 0;
      else if (e.type === "prayer") s.prayers++;
    }
    return s;
  }
  function group(list, keyFn) {
    const map = new Map();
    list.forEach(e => { const k = keyFn(e.t); if (!map.has(k)) map.set(k, []); map.get(k).push(e); });
    return [...map.entries()].sort((a, b) => b[1][0].t - a[1][0].t).map(([k, items]) => ({ key: k, items, t: items[0].t, sum: summary(items) }));
  }
  const byDay = list => group(list, t => { const d = new Date(t); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); });
  const byMonth = list => group(list, t => { const d = new Date(t); return d.getFullYear() + "-" + d.getMonth(); });
  function streak(now) {
    now = now || Date.now();
    const days = new Set(load().map(e => startOfDay(e.t)));
    let day = startOfDay(now), n = 0;
    if (!days.has(day)) day -= 86400000;
    while (days.has(day)) { n++; day -= 86400000; }
    return n;
  }
  function fmtSecs(s) { s = Math.round(s || 0); if (s < 60) return s + "s"; const m = Math.round(s / 60); return m < 60 ? m + " min" : Math.floor(m / 60) + "h " + (m % 60) + "m"; }
  root.Activity = { log, load, range, summary, byDay, byMonth, streak, startOfDay, fmtSecs };
})(typeof window !== "undefined" ? window : globalThis);
