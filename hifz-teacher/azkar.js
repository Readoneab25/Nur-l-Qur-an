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

  /* English meanings for the best-known azkar and duas (Sahih International for Qur'an; standard hisn al-Muslim wording for the rest).
     Matched on the Arabic with marks removed. Items without an entry simply show Arabic only. */
  const TR = [
    ["الله لا اله الا هو الحي القيوم", "Allah, there is no deity except Him, the Ever-Living, the Sustainer of all existence. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth. Who is it that can intercede with Him except by His permission? He knows what is before them and what will be after them, and they encompass nothing of His knowledge except what He wills. His Kursi extends over the heavens and the earth, and their preservation does not tire Him. And He is the Most High, the Most Great."],
    ["قل هو الله احد", "Say: He is Allah, the One. Allah, the Eternal Refuge. He neither begets nor is born, nor is there to Him any equivalent."],
    ["قل اعوذ برب الفلق", "Say: I seek refuge in the Lord of daybreak, from the evil of what He created, from the evil of darkness when it settles, from the evil of those who blow on knots, and from the evil of an envier when he envies."],
    ["قل اعوذ برب الناس", "Say: I seek refuge in the Lord of mankind, the Sovereign of mankind, the God of mankind, from the evil of the retreating whisperer who whispers in the breasts of mankind, among jinn and among men."],
    ["رضيت بالله ربا", "I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad (peace be upon him) as my Prophet."],
    ["اللهم انت ربي لا اله الا انت خلقتني", "O Allah, You are my Lord, none has the right to be worshipped but You. You created me and I am Your servant, and I keep Your covenant and promise as best I can. I seek refuge in You from the evil of what I have done. I acknowledge Your favour upon me and I acknowledge my sin, so forgive me, for none forgives sins but You."],
    ["حسبي الله لا اله الا هو عليه توكلت", "Allah is sufficient for me. None has the right to be worshipped but Him. In Him I place my trust, and He is the Lord of the Mighty Throne."],
    ["بسم الله الذي لا يضر مع اسمه شيء", "In the name of Allah, with whose name nothing on earth or in heaven can cause harm, and He is the All-Hearing, the All-Knowing."],
    ["اللهم بك اصبحنا", "O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the resurrection."],
    ["اللهم بك امسينا", "O Allah, by You we enter the evening and by You we enter the morning, by You we live and by You we die, and to You is the final return."],
    ["لا اله الا الله وحده لا شريك له له الملك وله الحمد", "None has the right to be worshipped but Allah alone, with no partner. His is the dominion and His is the praise, and He is over all things capable."],
    ["باسمك اللهم اموت واحيا", "In Your name, O Allah, I die and I live."],
    ["الحمد لله الذي احيانا بعد ما اماتنا", "All praise is for Allah who gave us life after having caused us to die, and to Him is the resurrection."],
    ["اللهم اني اسالك العفو والعافيه", "O Allah, I ask You for pardon and well-being in this world and in the next."],
    ["اللهم عافني في بدني", "O Allah, grant me well-being in my body. O Allah, grant me well-being in my hearing. O Allah, grant me well-being in my sight. None has the right to be worshipped but You."],
    ["اللهم اني اعوذ بك من الهم والحزن", "O Allah, I seek refuge in You from worry and grief, from weakness and laziness, from miserliness and cowardice, and from being overcome by debt and overpowered by men."],
    ["اعوذ بكلمات الله التامات من شر ما خلق", "I seek refuge in the perfect words of Allah from the evil of what He has created."],
    ["اللهم اني اسالك علما نافعا", "O Allah, I ask You for beneficial knowledge, good provision and accepted deeds."],
    ["يا حي يا قيوم برحمتك استغيث", "O Ever-Living, O Sustainer, in Your mercy I seek relief. Set right all my affairs and do not leave me to myself even for the blink of an eye."],
    ["رب اغفر لي وتب علي", "My Lord, forgive me and accept my repentance, for You are the Ever-Accepting of repentance, the Most Merciful."],
    ["ربنا اتنا في الدنيا حسنه", "Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire."],
    ["اللهم صل وسلم على نبينا محمد", "O Allah, send prayers and peace upon our Prophet Muhammad."],
    ["اللهم اجرني من النار", "O Allah, protect me from the Fire."]
  ];
  const EXACT = { "سبحان الله وبحمده": "Glory and praise be to Allah.", "سبحان الله": "Glory be to Allah.", "الحمد لله": "All praise is for Allah.", "الله اكبر": "Allah is the Greatest.", "استغفر الله": "I seek forgiveness from Allah.", "لا اله الا الله": "None has the right to be worshipped but Allah.", "سبحان الله العظيم": "Glory be to Allah, the Almighty." };
  function plain(t) {
    return String(t || "").replace(/ی/g, "ي").replace(/ک/g, "ك").replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D3-\u08FF\u0621]/g, "")
      .replace(/[ٱأإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[^\u0621-\u064A\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  /* Full English meanings shipped with the app (azkar-en.json): adhkar from the Fitrahive dua-dhikr data (MIT),
     Qur'anic duas from the verses they come from. Loaded once, works offline. */
  let EN_MAP = null;
  fetch("./azkar-en.json").then(r => r.ok ? r.json() : null).then(j => { if (j) { EN_MAP = j; try { renderList(); } catch (_) {} } }).catch(() => {});
  function english(text) {
    const n = plain(text); if (!n) return "";
    if (EN_MAP && EN_MAP[n]) return EN_MAP[n];
    if (EXACT[n]) return EXACT[n];
    const hit = TR.find(x => n.includes(x[0]));
    return hit ? hit[1] : "";
  }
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
      const en = english(it.text);
      if (en) { const e = document.createElement("div"); e.className = "zikr-en"; e.lang = "en"; e.textContent = en; e.style.whiteSpace = "pre-line"; card.append(txt, e); } else card.append(txt);
      const meta = document.createElement("div"); meta.className = "zikr-meta";
      const ref = document.createElement("span"); ref.textContent = [it.desc, it.ref].filter(Boolean).join(" · ");
      const badge = document.createElement("b"); badge.className = "zikr-count"; badge.textContent = left <= 0 ? "✓" : (it.count > 1 ? left + " / " + it.count : "tap");
      meta.append(ref, badge); card.append(meta);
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
