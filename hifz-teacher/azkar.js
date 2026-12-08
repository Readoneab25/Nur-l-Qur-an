"use strict";
/* Azkar & duas (from an open dataset, cached for offline use) and a digital tasbih. */
(function () {
  const SRC = "https://raw.githubusercontent.com/nawafalqari/azkar-api/56df51279ab6eb86dc2f6202c7de26c8948331c1/azkar.json";
  const DATA_CACHE = "hifz-data-v1";
  const EN = { "أذكار الصباح": "Morning azkar", "أذكار المساء": "Evening azkar", "أذكار النوم": "Before sleep", "أذكار الاستيقاظ": "Waking up", "أذكار بعد السلام من الصلاة المفروضة": "After the prayer", "تسابيح": "Tasbih", "أدعية الأنبياء": "Duas of the Prophets", "أذكار الآذان": "During the adhan", "دعاء دخول المنزل": "Entering the home", "دعاء الخروج من المنزل": "Leaving the home", "دعاء الخروج من المسجد": "Leaving the mosque", "دعاء دخول المسجد": "Entering the mosque", "دعاء الكرب": "In distress", "دعاء الهم والحزن": "Anxiety and sorrow", "دعاء السفر": "Travel", "دعاء الاستخارة": "Istikhara" };
  /* Small built-in set so the page is never empty offline. */
  const ESSENTIALS = {
    "Essentials": [
      { text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ", count: 100, ref: "Sahih al-Bukhari 6405", desc: "" },
      { text: "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالإِسْلامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا", count: 3, ref: "Sahih Muslim 2727", desc: "" },
      { text: "سُبْحَانَ اللَّهِ", count: 33, ref: "After the prayer", desc: "" },
      { text: "الْحَمْدُ لِلَّهِ", count: 33, ref: "After the prayer", desc: "" },
      { text: "اللَّهُ أَكْبَرُ", count: 34, ref: "After the prayer", desc: "" },
      { text: "أَسْتَغْفِرُ اللَّهَ", count: 3, ref: "After the prayer", desc: "" }
    ]
  };
  const el = id => document.getElementById(id);
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  let data = null, current = "", progress = {};

  /* The dataset carries stray escape text (a literal backslash-n and commas). Clean it for display. */
  function cleanText(t) {
    return String(t == null ? "" : t)
      .replace(/\\r\\n|\\n|\\r/g, "\n")
      .replace(/\\"/g, '"')
      .replace(/\r\n|\r/g, "\n")
      .replace(/\n\s*[,،]\s*(?=\S)/g, "\n")
      .replace(/^[\s",]+|[\s",]+$/g, "")
      .replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  function normalize(raw) {
    const out = {};
    const push = (cat, it) => {
      if (!it || typeof it !== "object") return;
      const text = cleanText(it.content || it.text || it.zekr || it.arabic || "");
      if (!text || it.category === "stop") return;
      const d = it.description;
      (out[cat] = out[cat] || []).push({ text, count: parseInt(it.count, 10) || 1, ref: cleanText(it.reference || ""), desc: cleanText(typeof d === "string" ? d : (d && d.arabic) || "") });
    };
    if (Array.isArray(raw)) raw.forEach(it => push(it && it.category || "Adhkar", it));
    else if (raw && typeof raw === "object") Object.keys(raw).forEach(k => { const v = raw[k]; if (Array.isArray(v)) v.forEach(it => push(it && it.category || k, it)); });
    return out;
  }
  async function load() {
    if (data) return data;
    try {
      const c = await caches.open(DATA_CACHE);
      let r = await c.match(SRC);
      if (!r && navigator.onLine) { const f = await fetch(SRC); if (f.ok) { await c.put(SRC, f.clone()); r = f; } }
      if (r) { const n = normalize(await r.json()); if (Object.keys(n).length) { data = Object.assign({}, ESSENTIALS, n); return data; } }
    } catch (_) {}
    data = ESSENTIALS; return data;
  }
  const label = k => EN[k] ? EN[k] + " · " + k : k;
  function stateKey(cat) { return "azkar|" + today() + "|" + cat; }
  function loadProgress(cat) { try { return JSON.parse(cache.get(stateKey(cat)) || "{}"); } catch (_) { return {}; } }

  function renderList() {
    const root = el("azkarList"); if (!root || !data || !data[current]) return;
    const items = data[current]; progress = loadProgress(current);
    root.replaceChildren();
    items.forEach((it, i) => {
      const card = document.createElement("button"); card.type = "button"; card.className = "zikr";
      const left = it.count - (progress[i] || 0);
      card.classList.toggle("done", left <= 0);
      const txt = document.createElement("div"); txt.className = "zikr-text"; txt.dir = "rtl"; txt.textContent = it.text;
      const meta = document.createElement("div"); meta.className = "zikr-meta";
      const ref = document.createElement("span"); ref.textContent = [it.desc, it.ref].filter(Boolean).join(" · ");
      const badge = document.createElement("b"); badge.className = "zikr-count"; badge.textContent = left <= 0 ? "✓" : (it.count > 1 ? left + " / " + it.count : "tap");
      meta.append(ref, badge); card.append(txt, meta);
      card.addEventListener("click", () => tap(i, card, badge));
      root.append(card);
    });
    updateSummary();
  }
  function totalDone() { const items = data[current] || []; return items.filter((it, i) => (progress[i] || 0) >= it.count).length; }
  function updateSummary() {
    const items = (data && data[current]) || [];
    const n = el("azkarSummary"); if (n) n.textContent = totalDone() + " of " + items.length + " complete today";
  }
  function tap(i, card, badge) {
    const it = data[current][i], have = progress[i] || 0;
    if (have >= it.count) return;
    progress[i] = have + 1; cache.set(stateKey(current), JSON.stringify(progress));
    const left = it.count - progress[i];
    badge.textContent = left <= 0 ? "✓" : left + " / " + it.count;
    if (navigator.vibrate && $("vibrationToggle") && $("vibrationToggle").checked) { try { navigator.vibrate(left <= 0 ? 35 : 8); } catch (_) {} }
    if (left <= 0) {
      card.classList.add("done"); updateSummary();
      if (totalDone() === data[current].length) { Activity.log({ type: "dhikr", name: label(current), count: data[current].reduce((a, x) => a + x.count, 0) }); const s = el("azkarSummary"); if (s) s.textContent = "Complete today. May Allah accept it."; }
    }
  }
  async function show() {
    const sel = el("azkarCategory"), st = el("azkarStatus");
    if (st) st.textContent = "Loading…";
    await load();
    const keys = Object.keys(data);
    const known = keys.filter(k => EN[k] || k === "Essentials"), rest = keys.filter(k => !known.includes(k));
    const ordered = known.concat(rest);
    if (sel && sel.options.length !== ordered.length) {
      sel.replaceChildren(...ordered.map(k => { const o = document.createElement("option"); o.value = k; o.textContent = k === "Essentials" ? "Essentials (always available)" : label(k); return o; }));
    }
    const saved = cache.get("azkar-cat");
    current = (sel && saved && data[saved]) ? saved : ordered[0];
    if (sel) sel.value = current;
    if (st) st.textContent = data === ESSENTIALS ? (navigator.onLine ? "Showing essentials only. The full library could not load." : "Offline. Connect once to download the full azkar library; it is then saved for offline use.") : "";
    renderList();
  }

  /* ---------- tasbih ---------- */
  const DHIKR = [["Subhanallah", "سُبْحَانَ اللَّهِ"], ["Alhamdulillah", "الْحَمْدُ لِلَّهِ"], ["Allahu Akbar", "اللَّهُ أَكْبَرُ"], ["La ilaha illallah", "لَا إِلَٰهَ إِلَّا اللَّهُ"], ["Astaghfirullah", "أَسْتَغْفِرُ اللَّهَ"], ["Salawat", "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ"]];
  let T = Object.assign({ phrase: 0, count: 0, target: 33, rounds: 0 }, (() => { try { return JSON.parse(cache.get("tasbih") || "{}"); } catch (_) { return {}; } })());
  let unlogged = 0, logTimer = 0;
  const saveT = () => cache.set("tasbih", JSON.stringify(T));
  function dayTotal() { return Number(cache.get("tasbih-day|" + today()) || 0); }
  function flushLog() { if (unlogged > 0) { Activity.log({ type: "dhikr", name: DHIKR[T.phrase][0], count: unlogged }); unlogged = 0; } }
  function renderT() {
    const set = (id, t) => { const n = el(id); if (n) n.textContent = t; };
    set("tsCount", T.count); set("tsArabic", DHIKR[T.phrase][1]); set("tsName", DHIKR[T.phrase][0]);
    set("tsRounds", T.rounds + (T.rounds === 1 ? " round" : " rounds")); set("tsToday", dayTotal() + " today");
    const ring = el("tsRing"); if (ring) { const frac = T.target ? Math.min(1, T.count / T.target) : 0; ring.setAttribute("stroke-dasharray", (frac * 565.5).toFixed(1) + " 565.5"); }
    const ph = el("tsPhrase"); if (ph && ph.options.length !== DHIKR.length) ph.replaceChildren(...DHIKR.map(([n], i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = n; return o; }));
    if (ph) ph.value = String(T.phrase);
    const tg = el("tsTarget"); if (tg) tg.value = String(T.target);
  }
  function countUp() {
    T.count++; unlogged++; cache.set("tasbih-day|" + today(), String(dayTotal() + 1));
    const hit = T.target && T.count >= T.target;
    if (hit) { T.rounds++; T.count = 0; }
    if (navigator.vibrate && $("vibrationToggle") && $("vibrationToggle").checked) { try { navigator.vibrate(hit ? [60, 40, 60] : 8); } catch (_) {} }
    saveT(); renderT();
    clearTimeout(logTimer); logTimer = setTimeout(flushLog, 6000);
  }
  function wire() {
    const on = (id, ev, fn) => { const n = el(id); if (n) n.addEventListener(ev, fn); };
    on("azkarCategory", "change", e => { current = e.target.value; cache.set("azkar-cat", current); renderList(); });
    on("azkarReset", "click", () => { cache.set(stateKey(current), "{}"); renderList(); });
    on("tsTap", "click", countUp);
    on("tsReset", "click", () => { flushLog(); T.count = 0; T.rounds = 0; saveT(); renderT(); });
    on("tsPhrase", "change", e => { flushLog(); T.phrase = Number(e.target.value); T.count = 0; saveT(); renderT(); });
    on("tsTarget", "change", e => { T.target = Number(e.target.value); saveT(); renderT(); });
    document.addEventListener("pagechange", e => { if (e.detail === "azkarPage") show(); if (e.detail !== "tasbihPage") flushLog(); });
    window.addEventListener("pagehide", flushLog);
    renderT();
  }
  window.Azkar = { normalize, show, ESSENTIALS, cleanText };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})();
