"use strict";
/* Hifz Teacher — main app logic.
   Depends on names.js (window.NAMES_OF_ALLAH) and matcher.js (window.HifzMatcher). */
const API = "https://api.alquran.cloud/v1";
const $ = id => document.getElementById(id);
const M = window.HifzMatcher;
const namesOfAllah = window.NAMES_OF_ALLAH || [];

let surahs = [], currentHifz = null, hifzWords = [], hifzCursor = 0, alerts = 0;
let confirmedWords = new Set(), tentativeWords = new Set(), flaggedWords = new Set(), wordEls = [];
let recognition = null, listening = false, recognitionGeneration = 0, lastAlertAt = 0, lastFinalIndex = -1;
let mismatchStreak = 0, scrollFrame = 0, seg = { index: -1, startCursor: 0 };
let hifzSession = null, listenSince = 0;
let restartFailures = 0, networkErrors = 0, lastActivity = 0, watchdog = 0, wakeLock = null;
let lastAlertCursor = -1, sameWordAlerts = 0, hintTimer = 0;
let audioSurah = null, audioPlaying = false, audioLoadGeneration = 0, audioSeeking = false, audioIndex = 0;
let audioEl = $("surahAudio");
let localReady = false, localFailed = false, speechStartAt = 0, gotResult = true, lastScrollAt = 0, currentPage = "homePage";
const ICON_MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
let mqLoaded = false, lastReciter = null, gateOk = false;
const MQ = new Map();
const ICON_HOLD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';

const cache = {
  get(k) { try { return localStorage.getItem("nurquran:" + k); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem("nurquran:" + k, v); } catch (_) {} }
};
async function getJson(url) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 18000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw Error("HTTP " + r.status);
    const j = await r.json();
    if (j.code !== 200) throw Error(j.status || "API error");
    return j.data;
  } finally { clearTimeout(timer); }
}
const MIRROR = { hifzStatus: "liveStatus", heardText: "liveHeard", heardFeedback: "liveMatch", listenState: "liveState", micHint: "liveHint", positionText: "livePos", hifzPercent: "livePercent" };
function statusTone(text) {
  if (/(could not|failed|error|denied|unable|not available|unsupported|blocked|check your connection)/i.test(text)) return "error";
  if (/(possible|may have|not heard|mismatch|slow connection|waiting for|review)/i.test(text)) return "warning";
  if (/(masha allah|complete|saved|set for|started over|surah loaded|following your recitation|moved to|skipped one word|success)/i.test(text)) return "success";
  return "info";
}
const STATUS_ICONS = {
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  success: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
  warning: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v4M12 16h.01"/></svg>',
  error: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/></svg>'
};
function notifyCard(message, tone) {
  if (tone !== "error") return;
  const region = document.getElementById("toastRegion");
  if (!region) return;
  const key = String(message).trim();
  const now = Date.now();
  window.__nurToastSeen = window.__nurToastSeen || {};
  if (window.__nurToastSeen[key] && now - window.__nurToastSeen[key] < 5000) return;
  window.__nurToastSeen[key] = now;
  const card = document.createElement("div");
  card.className = "toast-card"; card.dataset.tone = tone; card.setAttribute("role", "alert");
  const icon = document.createElement("span"); icon.className = "toast-icon"; icon.innerHTML = STATUS_ICONS[tone];
  const copy = document.createElement("div"); copy.className = "toast-copy";
  const title = document.createElement("span"); title.className = "toast-title"; title.textContent = "Something needs attention";
  const body = document.createElement("span"); body.textContent = key;
  copy.append(title, body);
  const close = document.createElement("button"); close.className = "toast-close"; close.type = "button"; close.setAttribute("aria-label", "Dismiss notification");
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  close.addEventListener("click", () => card.remove());
  card.append(icon, copy, close); region.prepend(card);
  while (region.children.length > 3) region.lastElementChild.remove();
  window.setTimeout(() => { if (card.isConnected) card.remove(); }, 6500);
}
function safeText(el, value) {
  if (!el) return;
  const t = value == null ? "" : String(value);
  if (el.classList && el.classList.contains("status-line") && el.id !== "namesCount") {
    const tone = statusTone(t);
    el.replaceChildren();
    el.dataset.tone = tone;
    el.hidden = !t.trim();
    if (t.trim()) {
      const icon = document.createElement("span"); icon.className = "status-icon"; icon.innerHTML = STATUS_ICONS[tone];
      const copy = document.createElement("span"); copy.className = "status-copy"; copy.textContent = t;
      el.append(icon, copy);
      notifyCard(t, tone);
    }
  } else el.textContent = t;
  const m = MIRROR[el.id]; if (m) { const mt = document.getElementById(m); if (mt) mt.textContent = t; }
}
function decorateSectionHeadings() {
  const icons = [
    [/continue|pick up/i, '<path d="M4 12h14M12 6l6 6-6 6"/><path d="M4 5v14"/>'],
    [/today|glance|activity|journey/i, '<path d="M4 19V5M4 19h16"/><path d="m7 14 4-4 3 3 5-6"/>'],
    [/favorite|reciter/i, '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'],
    [/playlist/i, '<path d="M4 6h16M4 12h11M4 18h8"/><path d="m17 15 4 3-4 3z"/>'],
    [/mushaf|read|surah/i, '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v18H6.5A2.5 2.5 0 0 0 4 23z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v18h5.5A2.5 2.5 0 0 1 20 23z"/>'],
    [/prayer|ambience|sound|listen/i, '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="5"/>']
  ];
  document.querySelectorAll(".section-heading>div:first-child").forEach(host => {
    if (host.querySelector(".section-mark")) return;
    const label = host.querySelector(".label");
    const heading = host.querySelector("h2");
    const text = (label && label.textContent || "") + " " + (heading && heading.textContent || "");
    const match = icons.find(([re]) => re.test(text));
    if (!match) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("class", "section-mark"); svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = match[1]; host.prepend(svg);
  });
}
function matchMode() { const s = $("matchMode"); return (s && s.value) || "balanced"; }

/* ---------- navigation ---------- */
const PAGE_KEYS = { homePage: "home", hifzPage: "hifz", readPage: "read", audioPage: "listen", morePage: "more", prayerPage: "prayer", qiblaPage: "qibla", azkarPage: "azkar", tasbihPage: "tasbih", namesPage: "names" };
const PAGE_ORDER = Object.keys(PAGE_KEYS);
const PAGE_TITLES = { homePage: "Home", hifzPage: "Hifz", readPage: "Read", audioPage: "Listen", morePage: "More", prayerPage: "Prayer times", qiblaPage: "Qibla", azkarPage: "Azkar", tasbihPage: "Tasbih", namesPage: "99 Names" };
const SUBPAGES = ["prayerPage", "qiblaPage", "azkarPage", "tasbihPage", "namesPage"];
function setPage(id) {
  const dir = PAGE_ORDER.indexOf(id) >= PAGE_ORDER.indexOf(currentPage) ? "fwd" : "back";
  document.querySelectorAll(".page").forEach(p => { const on = p.id === id; p.classList.toggle("active-page", on); if (on) p.dataset.dir = dir; });
  const tab = SUBPAGES.includes(id) ? "morePage" : id;
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.page === tab));
  currentPage = id; document.body.dataset.page = id;
  safeText($("appbarTitle"), PAGE_TITLES[id]);
  if (id !== "hifzPage") stopListening();
  if (id === "audioPage") { probeReciters(); loadMp3Quran(); }
  window.scrollTo({ top: 0, behavior: "auto" });
  document.dispatchEvent(new CustomEvent("pagechange", { detail: id }));
}
function goPage(id) {
  if (id === currentPage) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  if (typeof navigator.vibrate === "function" && $("vibrationToggle") && $("vibrationToggle").checked) { try { navigator.vibrate(6); } catch (_) {} }
  const key = PAGE_KEYS[id];
  if (location.hash !== "#" + key) location.hash = key; else setPage(id);
}
function routeFromHash() {
  const key = location.hash.slice(1);
  const id = Object.keys(PAGE_KEYS).find(k => PAGE_KEYS[k] === key) || "homePage";
  if (id !== currentPage) setPage(id);
}
document.querySelectorAll(".nav-btn").forEach(b => b.addEventListener("click", () => goPage(b.dataset.page)));
window.addEventListener("hashchange", routeFromHash);


function option(s) { const o = document.createElement("option"); o.value = s.number; o.textContent = s.number + ". " + s.englishName + " — " + s.name; return o; }
async function getSurahList() {
  try { const d = await getJson(API + "/surah"); cache.set("surah-list", JSON.stringify(d)); return d; }
  catch (e) { const saved = cache.get("surah-list"); if (saved) { try { return JSON.parse(saved); } catch (_) {} } throw e; }
}
async function init() {
  restoreSettings();
  try {
    surahs = await getSurahList();
    ["hifzSurah", "readSurah", "audioSurah"].forEach(id => { const sel = $(id); sel.replaceChildren(...surahs.map(option)); });
    safeText($("readerStatus"), "Choose a Surah to begin.");
    renderNames(namesOfAllah);
    ["hifzSurah", "readSurah", "audioSurah"].forEach(id => {
      const v = cache.get("sel-" + id);
      if (v && surahs.some(s => String(s.number) === v)) $(id).value = v;
    });
    await openHifzSurah(Number($("hifzSurah").value) || 1);
    await openReaderSurah(Number($("readSurah").value) || 1);
    safeText($("audioStatus"), "Pick a Surah and a reciter, then press play.");
    if (window.afterInit) window.afterInit();
  } catch (e) {
    console.error(e);
    safeText($("readerStatus"), "Could not load the Surah catalogue. Check your connection and reload.");
    safeText($("hifzStatus"), "Could not load Surahs. Please check your connection.");
    renderNames(namesOfAllah);
  } finally { document.body.classList.add("ready"); }
}
async function getSurah(n, edition = "quran-uthmani") {
  const key = "surah-" + n + "-" + edition, saved = cache.get(key);
  if (saved) { try { return JSON.parse(saved); } catch (_) {} }
  const data = await getJson(API + "/surah/" + n + "/" + edition);
  cache.set(key, JSON.stringify(data));
  return data;
}

/* ---------- settings ---------- */
const PERSIST_CHECKS = ["hideText", "vibrationToggle", "autoScroll", "localToggle", "translationToggle", "readerLarge", "audioRepeat", "audioAutoNext", "ambFollow", "glowToggle"];
const PERSIST_SELECTS = ["matchMode", "recLang", "engineMode", "textSize", "audioSpeed", "soundPreset"];
function applyTextSize() { const v = { s: 0.88, m: 1, l: 1.18, xl: 1.4 }[$("textSize").value] || 1; document.documentElement.style.setProperty("--ms", v); }
function applySpeed() { const r = Number($("audioSpeed").value) || 1; audioEl.defaultPlaybackRate = r; audioEl.playbackRate = r; }
function restoreSettings() {
  PERSIST_SELECTS.forEach(id => { const v = cache.get("opt-" + id), el = $(id); if (v && el && el.options && [...el.options].some(o => o.value === v)) el.value = v; });
  PERSIST_CHECKS.forEach(id => { const v = cache.get("opt-" + id), el = $(id); if (v !== null && el) el.checked = v === "1"; });
  document.body.classList.toggle("large-arabic", $("readerLarge").checked);
  $("memorizeMode").classList.toggle("selected", $("hideText").checked);
  $("followMode").classList.toggle("selected", !$("hideText").checked);
  applyTextSize(); applySpeed();
}
function wirePersistence() {
  PERSIST_SELECTS.forEach(id => $(id).addEventListener("change", () => cache.set("opt-" + id, $(id).value)));
  PERSIST_CHECKS.forEach(id => $(id).addEventListener("change", () => cache.set("opt-" + id, $(id).checked ? "1" : "0")));
  $("textSize").addEventListener("change", applyTextSize);
  $("audioSpeed").addEventListener("change", applySpeed);
  $("sleepTimer").addEventListener("change", setSleep);
}
let sleepTimeout = 0;
function setSleep() {
  clearTimeout(sleepTimeout);
  const min = Number($("sleepTimer").value);
  if (!min) return;
  sleepTimeout = setTimeout(() => { audioEl.pause(); ambOn.clear(); refreshAmbTiles(); syncAmbience(); $("sleepTimer").value = "0"; safeText($("audioStatus"), "Sleep timer ended. Playback paused."); }, min * 60000);
  safeText($("audioStatus"), "Sleep timer set for " + min + " minutes.");
}

/* ---------- hifz: word map & rendering ---------- */
function makeWordMap() {
  hifzWords = [];
  currentHifz.ayahs.forEach((a, ai) => {
    a.text.trim().split(/\s+/).filter(Boolean).forEach((word, wi) => {
      const w = M.prepWord(word);
      w.ayahIndex = ai; w.wordIndex = wi; w.ayahNumber = a.numberInSurah;
      hifzWords.push(w);
    });
  });
  /* Ayah 1 of most Surahs carries the Bismillah; reciters may or may not say it. */
  if (currentHifz.number !== 1 && currentHifz.number !== 9 && hifzWords.length > 4) {
    const b = ["بسم", "الله", "الرحمن", "الرحيم"].map(x => M.prepWord(x).sk);
    if (b.every((sk, i) => hifzWords[i].sk === sk)) for (let i = 0; i < 4; i++) hifzWords[i].optional = true;
  }
}
/* Remember missed (red) and uncertain (yellow) words so they survive pause, closing the app and coming back. */
function saveMarks() {
  if (!currentHifz) return;
  try { cache.set("marks-" + currentHifz.number, JSON.stringify({ f: [...flaggedWords], t: [...tentativeWords], a: alerts })); } catch (_) {}
}
function loadMarks(n) {
  try {
    const m = JSON.parse(cache.get("marks-" + n) || "null"); if (!m) return false;
    const ok = i => Number.isInteger(i) && i >= 0 && i < hifzWords.length;
    (m.f || []).filter(ok).forEach(i => flaggedWords.add(i));
    (m.t || []).filter(ok).forEach(i => tentativeWords.add(i));
    alerts = Number(m.a) || 0;
    return flaggedWords.size + tentativeWords.size > 0;
  } catch (_) { return false; }
}
function revealHifzCards(show) {
  ["hifzHeardCard", "hifzMushafCard"].forEach(id => { const c = $(id); if (c) c.hidden = !show; });
}
function resetProgress() {
  hifzCursor = 0; alerts = 0; mismatchStreak = 0; sameWordAlerts = 0; lastAlertCursor = -1;
  confirmedWords = new Set(); tentativeWords = new Set(); flaggedWords = new Set();
  seg = { index: -1, startCursor: 0 };
}
async function openHifzSurah(n) {
  stopListening();
  safeText($("hifzStatus"), "Loading Surah…");
  try {
    currentHifz = await getSurah(n);
    makeWordMap(); resetProgress();
    const saved = Number(cache.get("progress-" + n));
    if (saved > 0 && saved < hifzWords.length) { hifzCursor = saved; for (let i = 0; i < saved; i++) confirmedWords.add(i); seg.startCursor = saved; }
    const hadMarks = loadMarks(n);
    for (const i of flaggedWords) confirmedWords.delete(i);
    for (const i of tentativeWords) confirmedWords.delete(i);
    revealHifzCards(saved > 0 || hadMarks);
    safeText($("hifzTitle"), currentHifz.englishName + " • " + currentHifz.name);
    renderHifz(); updateHifzProgress();
    safeText($("hifzStatus"), "Surah loaded. Start continuous listening when ready.");
  } catch (e) { console.error(e); safeText($("hifzStatus"), "Could not load this Surah. Check your connection."); }
}
function renderHifz() {
  const root = $("hifzMushaf"); root.replaceChildren(); wordEls = [];
  if (!currentHifz) return;
  let gi = 0;
  const frag = document.createDocumentFragment();
  currentHifz.ayahs.forEach(a => {
    const wrap = document.createElement("span"); wrap.className = "mushaf-ayah";
    a.text.trim().split(/\s+/).filter(Boolean).forEach(() => {
      const i = gi++, span = document.createElement("span");
      span.className = "mushaf-word"; span.dataset.index = i;
      wordEls[i] = span; paintWord(i);
      wrap.append(span, document.createTextNode(" "));
    });
    const marker = document.createElement("span"); marker.className = "ayah-marker"; marker.textContent = a.numberInSurah;
    wrap.append(marker, document.createTextNode(" "));
    frag.append(wrap);
  });
  root.append(frag);
  scrollToCurrentWord();
}
function paintWord(i) {
  const el = wordEls[i], w = hifzWords[i]; if (!el || !w) return;
  const flagged = flaggedWords.has(i), tent = tentativeWords.has(i), done = i < hifzCursor;
  el.classList.toggle("flagged", flagged);
  el.classList.toggle("tentative", !flagged && tent && done);
  el.classList.toggle("confirmed", done && !flagged && !tent);
  el.classList.toggle("expected", i === hifzCursor);
  const show = !$("hideText").checked || done;
  const text = show ? w.text : "•••";
  if (el.textContent !== text) el.textContent = text;
}
function paintRange(lo, hi) { for (let i = Math.max(0, lo); i <= Math.min(hi, hifzWords.length - 1); i++) paintWord(i); scrollToCurrentWord(); }
function paintAll() { for (let i = 0; i < hifzWords.length; i++) paintWord(i); scrollToCurrentWord(); syncDock(); }
function scrollToCurrentWord() {
  if (!$("autoScroll").checked || !listening || scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    const el = wordEls[hifzCursor]; if (!el) return;
    const rect = el.getBoundingClientRect();
    const stack = $("bottomStack"), bar = $("liveBar"), topLimit = (bar && document.body.classList.contains("is-listening") ? bar.getBoundingClientRect().bottom : 56) + 16, bottomLimit = window.innerHeight - ((stack && stack.offsetHeight) || 150) - 44; /* clear of the dock and tab bar */
    let delta = 0;
    if (rect.top < topLimit) delta = rect.top - topLimit; else if (rect.bottom > bottomLimit) delta = rect.bottom - bottomLimit;
    if (Math.abs(delta) > 2) {
      const now = Date.now(), calm = !window.matchMedia("(prefers-reduced-motion: reduce)").matches && now - lastScrollAt > 900;
      lastScrollAt = now;
      window.scrollBy({ top: delta, behavior: calm ? "smooth" : "auto" });
    }
  });
}
function syncDock() {
  const total = hifzWords.length, w = hifzWords[hifzCursor];
  const word = $("dockWord"), toggle = $("dockToggle");
  if (!word || !toggle) return;
  safeText(word, w ? ($("hideText").checked ? "•••" : w.text) : "—");
  safeText($("dockPos"), total ? (w ? "Ayah " + w.ayahNumber + " · " + Math.round(hifzCursor / total * 100) + "%" : "Complete") : "");
  safeText($("dockState"), listening ? "Listening" : (hifzCursor > 0 && hifzCursor < total ? "Paused" : (total && hifzCursor >= total ? "Done" : "Ready")));
  toggle.innerHTML = listening ? ICON_HOLD : ICON_MIC;
  toggle.setAttribute("aria-label", listening ? "Pause listening" : "Start listening");
  $("dockSkip").disabled = !listening;
  safeText($("startHifz"), hifzCursor > 0 && hifzCursor < total ? "Continue listening" : "Start listening");
}
function updateHifzProgress() {
  showExpectedWord(); syncDock();
  if (currentHifz) cache.set("progress-" + currentHifz.number, String(hifzCursor));
  saveMarks();
  const total = hifzWords.length, pct = total ? Math.round(hifzCursor / total * 100) : 0;
  safeText($("hifzPercent"), pct + "%");
  if (currentHifz) cache.set("hifz-last", JSON.stringify({ n: currentHifz.number, name: currentHifz.englishName, pct }));
  $("hifzProgress").style.width = pct + "%";
  safeText($("positionText"), hifzCursor < total ? "Ayah " + hifzWords[hifzCursor].ayahNumber + " • Word " + (hifzWords[hifzCursor].wordIndex + 1) : "Surah complete");
  safeText($("confirmedText"), confirmedWords.size + " words followed");
  safeText($("alertText"), alerts + " alerts");
  if (total && hifzCursor >= total) {
    stopListening();
    safeText($("hifzStatus"), "Masha Allah. You reached the end of this Surah.");
    safeText($("listenState"), "COMPLETE");
  }
}
function showExpectedWord() { const w = hifzWords[hifzCursor]; safeText($("expectedWordLine"), w ? w.text : "Surah complete"); }
function showHeardFeedback(m) {
  const t = i => (hifzWords[i] && hifzWords[i].text) || "";
  const parts = [];
  if (m.matched.length) parts.push("Matched: " + m.matched.map(x => t(x.index)).filter(Boolean).join(" "));
  const miss = m.missing.filter(i => !hifzWords[i].optional);
  if (miss.length) parts.push("Not heard: " + miss.map(t).join(" "));
  if (m.unexpected.length) parts.push("Extra heard: " + m.unexpected.join(" "));
  safeText($("heardFeedback"), parts.join(" · ") || "No clear Quran word matched yet.");
}
function vibrateMistake() {
  if (!$("vibrationToggle").checked || typeof navigator.vibrate !== "function") return;
  const now = Date.now(); if (now - lastAlertAt < 1400) return; lastAlertAt = now;
  try { navigator.vibrate(65); } catch (_) {}
}

/* ---------- hifz: following the recitation ---------- */
function bestAlignment(alts, start) {
  let best = null;
  for (const alt of alts) {
    const tokens = M.tokenize(alt); if (!tokens.length) continue;
    const m = M.align(tokens, hifzWords, start, matchMode());
    m.text = alt; m.tokens = tokens;
    if (!best || m.score > best.score + 1) best = m;
  }
  return best;
}
function applyAlignment(m, isFinal) {
  const prev = hifzCursor;
  let lo = Math.min(prev, m.end), hi = Math.max(prev, m.end);
  const touch = i => { if (i < lo) lo = i; if (i > hi) hi = i; };
  for (const x of m.matched) {
    touch(x.index); flaggedWords.delete(x.index);
    if (x.quality === 2) { confirmedWords.add(x.index); tentativeWords.delete(x.index); }
    else if (!confirmedWords.has(x.index)) tentativeWords.add(x.index);
  }
  for (const i of m.tentative) { touch(i); flaggedWords.delete(i); if (!confirmedWords.has(i)) tentativeWords.add(i); }
  const realMissing = m.missing.filter(i => !hifzWords[i].optional);
  if (isFinal) for (const i of realMissing) { if (!confirmedWords.has(i)) flaggedWords.add(i); touch(i); }
  if (m.end > hifzCursor) hifzCursor = m.end;
  paintRange(lo, hi + 1);
  showHeardFeedback(m);
  updateHifzProgress();
  if (hifzCursor >= hifzWords.length) return;
  if (m.repeat && m.end <= prev) { safeText($("listenState"), "FOLLOWING"); safeText($("hifzStatus"), "Repeating an earlier part — fine. Continue when ready."); return; }
  if (isFinal && realMissing.length) { safeText($("listenState"), "REVIEW"); safeText($("hifzStatus"), "A word may have been skipped or not heard. Red words need checking — say them again to clear them."); }
  else if (isFinal && m.tentative.length) { safeText($("listenState"), "CHECK CLOSE MATCH"); safeText($("hifzStatus"), "A close Arabic match was heard. Amber words need review; they are not confirmed as exact."); }
  else { safeText($("listenState"), "FOLLOWING"); safeText($("hifzStatus"), "Following your recitation at Ayah " + hifzWords[hifzCursor].ayahNumber + "."); }
}
function registerMismatch(m) {
  const tail = m.tokens.slice(m.tokens.length - m.leftover);
  if (!tail.length || tail.every(t => t.length < 3) || hifzCursor >= hifzWords.length) return;
  mismatchStreak++;
  if (mismatchStreak < 2) { safeText($("listenState"), "CHECKING"); safeText($("hifzStatus"), "Checking a possible mismatch. Waiting for another clear result before alerting."); return; }
  mismatchStreak = 0; alerts++;
  if (lastAlertCursor === hifzCursor) sameWordAlerts++; else { lastAlertCursor = hifzCursor; sameWordAlerts = 1; }
  vibrateMistake();
  let msg = "Possible mismatch near Ayah " + hifzWords[hifzCursor].ayahNumber + ". The next expected word stays visible; speech recognition can be wrong.";
  if (sameWordAlerts >= 2) msg += " If the microphone keeps missing this word, tap “Skip word” or tap the word itself to move on.";
  safeText($("hifzStatus"), msg); safeText($("listenState"), "CHECK WORD");
  updateHifzProgress();
}
function handleResult(alts, isFinal, index) {
  if (!listening || hifzCursor >= hifzWords.length) return;
  if (seg.index !== index) seg = { index, startCursor: hifzCursor };
  const m = bestAlignment(alts, seg.startCursor);
  if (!m) return;
  safeText($("heardText"), m.text + (isFinal ? "" : " …"));
  if (m.matched.length) {
    applyAlignment(m, isFinal);
    if (isFinal) { if (m.leftover >= 2) registerMismatch(m); else mismatchStreak = 0; }
    if (isFinal) sameWordAlerts = m.leftover >= 2 ? sameWordAlerts : 0;
    return;
  }
  if (isFinal) registerMismatch(m);
}

/* ---------- hifz: moving manually ---------- */
function jumpTo(i) {
  if (!hifzWords.length) return;
  i = Math.max(0, Math.min(hifzWords.length, i));
  hifzCursor = i; mismatchStreak = 0; sameWordAlerts = 0;
  for (let k = i; k < hifzWords.length; k++) { flaggedWords.delete(k); tentativeWords.delete(k); confirmedWords.delete(k); }
  seg.startCursor = hifzCursor;
  paintAll(); updateHifzProgress();
  if (hifzCursor < hifzWords.length) safeText($("hifzStatus"), "Moved to Ayah " + hifzWords[hifzCursor].ayahNumber + ". Continue reciting from the highlighted word.");
}
function skipWord() {
  if (hifzCursor >= hifzWords.length) return;
  const i = hifzCursor;
  tentativeWords.add(i); hifzCursor = i + 1; seg.startCursor = hifzCursor; mismatchStreak = 0; sameWordAlerts = 0;
  paintRange(i, i + 1); updateHifzProgress();
  if (hifzCursor < hifzWords.length) safeText($("hifzStatus"), "Skipped one word. Continue from the highlighted word.");
}
function restartSurah() {
  const was = listening;
  resetProgress(); if (currentHifz) { cache.set("progress-" + currentHifz.number, "0"); cache.set("marks-" + currentHifz.number, "null"); } paintAll(); updateHifzProgress();
  safeText($("heardText"), "Your recognised words will appear here.");
  safeText($("heardFeedback"), "Confirmed words appear here.");
  safeText($("hifzStatus"), was ? "Started over. Keep reciting." : "Started over. Start listening when ready.");
  if (was) safeText($("listenState"), "LISTENING");
}

/* ---------- speech recognition ---------- */
function showHint(text, ms) {
  const el = $("micHint"); if (!el) return;
  clearTimeout(hintTimer); safeText(el, text);
  if (ms) hintTimer = setTimeout(() => { if (el.textContent === text) safeText(el, ""); }, ms);
}
function makeSpeech() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  const rec = new SR();
  rec.lang = ($("recLang") && $("recLang").value) || "ar-SA";
  rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3;
  if (localReady && !localFailed && $("localToggle") && $("localToggle").checked) { try { rec.processLocally = true; } catch (_) {} }
  const alive = () => listening && recognition === rec;
  rec.onstart = () => { if (!alive()) return; lastActivity = Date.now(); lastFinalIndex = -1; seg = { index: -1, startCursor: hifzCursor }; restartFailures = 0; safeText($("listenState"), "LISTENING"); };
  rec.onaudiostart = () => { if (alive()) { lastActivity = Date.now(); showHint("Microphone is on. Recite when ready."); } };
  rec.onspeechstart = () => { if (alive()) { lastActivity = Date.now(); speechStartAt = Date.now(); gotResult = false; showHint("Hearing you…"); } };
  rec.onspeechend = () => { if (alive()) lastActivity = Date.now(); };
  rec.onnomatch = () => { if (alive()) { lastActivity = Date.now(); showHint("The service heard sound but could not match words. Try speaking a little slower and closer to the mic.", 6000); } };
  rec.onresult = e => {
    if (!alive()) return;
    lastActivity = Date.now(); networkErrors = 0;
    if (!gotResult && speechStartAt) { gotResult = true; if (Date.now() - speechStartAt > 2500) showHint("Slow connection: following may lag behind.", 4000); }
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i];
      const alts = Array.from(result).map(x => x.transcript).filter(Boolean);
      if (!alts.length) continue;
      if (result.isFinal) { if (i <= lastFinalIndex) continue; lastFinalIndex = i; }
      handleResult(alts, result.isFinal, i);
    }
  };
  rec.onerror = e => {
    if (!alive()) return;
    lastActivity = Date.now();
    const err = e.error;
    if (err === "no-speech" || err === "aborted") return;
    if ((err === "language-not-supported" || err === "service-not-allowed") && localReady && !localFailed) { localFailed = true; showHint("On-device engine unavailable. Using online recognition.", 4000); return; }
    if (err === "network") {
      networkErrors++;
      if (networkErrors <= 3) { showHint("Connection hiccup — reconnecting…", 3000); return; }
    }
    const messages = {
      "not-allowed": "Microphone permission denied. Allow microphone access in Settings.",
      "service-not-allowed": "Speech recognition is unavailable on this device.",
      "audio-capture": "No microphone was found.",
      "network": "Arabic speech recognition needs a stable internet connection.",
      "language-not-supported": "This Arabic accent is not supported here. Choose another one under “Arabic accent for the microphone”."
    };
    safeText($("hifzStatus"), messages[err] || "Listening error: " + err);
    stopListening();
  };
  rec.onend = () => {
    if (!alive()) return;
    const gen = recognitionGeneration;
    setTimeout(() => { if (listening && recognition === rec && gen === recognitionGeneration) respawn(); }, 120);
  };
  return rec;
}
/* The browser's on-device speech API does not exist inside Android's web view, and asking for it makes the
   browser kill the whole page. So never touch it in the native app or in any web view. */
function inWebView() {
  try { if (window.Capacitor && typeof Capacitor.isNativePlatform === "function" && Capacitor.isNativePlatform()) return true; } catch (_) {}
  return /; wv\)|\bVersion\/[\d.]+ Chrome\/[\d.]+ Mobile/.test(navigator.userAgent || "") && /Android/.test(navigator.userAgent || "") && /; wv\)/.test(navigator.userAgent || "");
}
async function refreshLocal() {
  localReady = false; localFailed = false;
  if (inWebView()) return;
  try {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || typeof SR.available !== "function") return;
    const opts = { langs: [($("recLang") && $("recLang").value) || "ar-SA"], processLocally: true };
    const st = await SR.available(opts);
    if (st === "available") localReady = true;
    else if (st === "downloadable" && typeof SR.install === "function") SR.install(opts).then(ok => { if (ok) localReady = true; }).catch(() => {});
  } catch (_) {}
}
function respawn() {
  if (!listening) return;
  const old = recognition;
  if (old) { old.onend = null; old.onresult = null; old.onerror = null; try { old.abort(); } catch (_) {} }
  const rec = makeSpeech();
  if (!rec) { stopListening(); return; }
  recognition = rec;
  try { rec.start(); lastActivity = Date.now(); }
  catch (_) {
    restartFailures++;
    if (restartFailures >= 5) { stopListening(); safeText($("hifzStatus"), "The speech service disconnected. Tap Start to reconnect."); return; }
    setTimeout(() => { if (listening && recognition === rec) respawn(); }, 400);
  }
}
let localEngine = null;
function handleLocalText(text) {
  if (!listening || hifzCursor >= hifzWords.length) return;
  const tokens = M.tokenize(text); if (!tokens.length) return;
  const mode = matchMode(), start = M.locate(tokens, hifzWords, hifzCursor, mode);
  const m = M.align(tokens, hifzWords, start, mode); m.text = text; m.tokens = tokens;
  safeText($("heardText"), text);
  if (m.matched.length) { applyAlignment(m, true); if (m.leftover >= 3) registerMismatch(m); else mismatchStreak = 0; }
  else registerMismatch(m);
}
function engineFailed(e) {
  console.warn("Quran engine failed", e);
  stopListening();
  if ($("engineMode")) { $("engineMode").value = "google"; cache.set("opt-engineMode", "google"); }
  safeText($("hifzStatus"), "The Quran engine could not start (" + ((e && e.message) || "unknown error") + "). Switched back to Google recognition.");
}
async function startLocalEngine() {
  try {
    const mod = await import("./engine.js");
    if (!listening) return;
    localEngine = mod.start({
      onText: handleLocalText,
      onStatus: t => showHint(t),
      onReady: () => { showHint("Quran engine is listening. Recite.", 3000); safeText($("listenState"), "LISTENING"); },
      onError: engineFailed
    });
  } catch (e) { engineFailed(e); }
}
function endHifzSession() {
  const s = hifzSession; hifzSession = null; if (!s) return;
  const secs = Math.round((Date.now() - s.start) / 1000), words = Math.max(0, hifzCursor - s.from);
  if (secs >= 15 || words >= 3) Activity.log({ type: "hifz", surah: s.surah, name: s.name, words, secs });
}
function flushListen() {
  if (!listenSince || !audioSurah) { listenSince = 0; return; }
  const secs = Math.round((Date.now() - listenSince) / 1000); listenSince = 0;
  const o = $("audioReciter").selectedOptions && $("audioReciter").selectedOptions[0];
  if (secs >= 15) Activity.log({ type: "listen", surah: audioSurah.number, name: audioSurah.englishName, label: o ? o.textContent.replace(/ \(\d+ Surahs\)$/, "") : "", secs });
}
function logRead(ar) {
  const k = "read-log|" + ar.number, last = Number(cache.get(k) || 0);
  if (Date.now() - last > 20 * 60000) { cache.set(k, String(Date.now())); Activity.log({ type: "read", surah: ar.number, name: ar.englishName }); }
}
async function holdScreen() {
  try {
    if ("wakeLock" in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    }
  } catch (_) {}
}
function releaseScreen() { try { if (wakeLock) wakeLock.release(); } catch (_) {} wakeLock = null; }
function startListening() {
  if (listening) { stopListening(); return; }
  if (!hifzWords.length) return;
  const useQuran = $("engineMode") && $("engineMode").value === "quran" && !inWebView(); /* the in-page Quran model can run the phone out of memory inside the app, so the app uses Android recognition */
  if (!useQuran && !gateOk && cache.get("gateOff") !== "1") { openSheet($("gateSheet")); return; }
  if (!useQuran && !navigator.onLine) { safeText($("hifzStatus"), "Internet is required by the speech-recognition service. Reconnect and try again."); return; }
  audioEl.pause();
  revealHifzCards(true);
  if (window.Ambience) { try { Ambience.apply([], false); } catch (_) {} }
  if (window.Platform && Platform.focusMode) Platform.focusMode(true);
  const probe = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!useQuran && !probe) { safeText($("hifzStatus"), "Speech recognition is not available on this device."); return; }
  recognitionGeneration++; lastFinalIndex = -1; mismatchStreak = 0; restartFailures = 0; networkErrors = 0;
  seg = { index: -1, startCursor: hifzCursor };
  listening = true; $("startHifz").disabled = true; $("stopHifz").disabled = false;
  if ($("skipHifz")) $("skipHifz").disabled = false;
  document.body.classList.add("is-listening"); syncDock();
  hifzSession = { start: Date.now(), from: hifzCursor, surah: currentHifz ? currentHifz.number : 0, name: currentHifz ? currentHifz.englishName : "" };
  safeText($("listenState"), "STARTING");
  safeText($("hifzStatus"), navigator.vibrate ? "Listening continuously. Recite naturally; a short vibration marks a possible mismatch." : "Listening continuously. This browser does not expose phone vibration; mismatch feedback will be shown on screen.");
  lastActivity = Date.now();
  if (useQuran) { holdScreen(); startLocalEngine(); return; }
  const rec = makeSpeech(); recognition = rec;
  try { rec.start(); }
  catch (_) { stopListening(); safeText($("hifzStatus"), "Could not start the microphone. Check permission."); return; }
  holdScreen();
  clearInterval(watchdog);
  watchdog = setInterval(() => {
    if (listening && Date.now() - lastActivity > 25000) { lastActivity = Date.now(); respawn(); }
  }, 4000);
}
function stopListening() {
  const wasListening = listening;
  listening = false; recognitionGeneration++;
  clearInterval(watchdog); watchdog = 0;
  const old = recognition; recognition = null;
  if (old) { old.onend = null; old.onresult = null; old.onerror = null; try { old.abort(); } catch (_) {} }
  if (localEngine) { try { localEngine.stop(); } catch (_) {} localEngine = null; }
  releaseScreen(); saveMarks();
  if (wasListening && window.Platform && Platform.focusMode) Platform.focusMode(false);
  document.body.classList.remove("is-listening");
  if ($("startHifz")) $("startHifz").disabled = false;
  if ($("stopHifz")) $("stopHifz").disabled = true;
  if ($("skipHifz")) $("skipHifz").disabled = true;
  showHint("");
  if ($("listenState")) safeText($("listenState"), "PAUSED");
  syncDock();
  if (wasListening) endHifzSession();
}

/* ---------- reader ---------- */
function openMushafReader(data, translation) {
  const root = $("readerMushaf"); root.replaceChildren();
  data.ayahs.forEach((a, i) => {
    const wrap = document.createElement("div"); wrap.className = "reader-ayah"; wrap.dataset.i = i;
    const arabic = document.createElement("div"); arabic.className = "mushaf"; arabic.textContent = a.text + " ";
    const marker = document.createElement("span"); marker.className = "ayah-marker"; marker.textContent = a.numberInSurah;
    arabic.append(marker); wrap.append(arabic);
    if (translation && translation.ayahs && translation.ayahs[i]) {
      const en = document.createElement("p"); en.className = "translation"; en.textContent = translation.ayahs[i].text; en.hidden = !$("translationToggle").checked; wrap.append(en);
    }
    root.append(wrap);
  });
}
async function openReaderSurah(n) {
  safeText($("readerStatus"), "Loading Arabic text and translation…");
  try {
    const [ar, en] = await Promise.all([getSurah(n), getSurah(n, "en.sahih")]);
    safeText($("readerTitle"), ar.englishName + " • " + ar.name);
    safeText($("readerMeta"), ar.numberOfAyahs + " Ayahs • " + ar.revelationType + " • Uthmani script");
    openMushafReader(ar, en); logRead(ar);
    safeText($("readerStatus"), "Surah loaded. Arabic text is shown from AlQuran.cloud.");
  } catch (e) { console.error(e); safeText($("readerStatus"), "Could not load this Surah. Please check your internet connection."); }
}

/* ---------- names ---------- */
function renderNames(list) {
  const root = $("namesGrid"); root.replaceChildren();
  list.forEach((n, i) => {
    const card = document.createElement("article"); card.className = "name-card";
    const ar = document.createElement("div"); ar.className = "arabic-name"; ar.textContent = n.arabic;
    const trans = document.createElement("strong"); trans.textContent = (i + 1) + ". " + n.transliteration;
    const meaning = document.createElement("div"); meaning.className = "meaning"; meaning.textContent = n.meaning;
    const info = document.createElement("small"); info.textContent = n.info || "";
    card.append(ar, trans, meaning, info); root.append(card);
  });
  safeText($("namesCount"), list.length + " of " + namesOfAllah.length + " Names");
}

/* ---------- audio ---------- */
const RECITERS = [
  ["ar.alafasy", "Mishary Alafasy"],
  ["ar.abdulbasitmurattal", "Abdul Basit · Murattal"],
  ["ar.abdulbasitmujawwad", "Abdul Basit · Mujawwad"],
  ["ar.abdurrahmaansudais", "Abdurrahman As-Sudais"],
  ["ar.saoodshuraym", "Saud Ash-Shuraim"],
  ["ar.mahermuaiqly", "Maher Al-Muaiqly"],
  ["ar.husary", "Mahmoud Khalil Al-Husary"],
  ["ar.minshawi", "Mohamed Siddiq Al-Minshawi"],
  ["ar.shaatree", "Abu Bakr Ash-Shatri"],
  ["ar.hanirifai", "Hani Ar-Rifai"],
  ["ar.hudhaify", "Ali Al-Hudhaify"],
  ["ar.ahmedajamy", "Ahmad Al-Ajamy"],
  ["ar.muhammadayyoub", "Muhammad Ayyub"],
  ["ar.muhammadjibreel", "Muhammad Jibreel"],
  ["ar.abdullahbasfar", "Abdullah Basfar"],
  ["ar.abdulazizazzahrani", "Abdulaziz Az-Zahrani"]
];
/* [value, label, folder, surahs (null = all 114), plain file names as a fallback] */
const STATIC_MQ = [
  ["mq:static:akdr", "Ibrahim Al-Akdar", "https://server6.mp3quran.net/akdr/", null, false],
  ["mq:static:mosad", "Abdulrahman Mosad (12 Surahs)", "https://archive.org/download/010_20221110/", [10, 19, 23, 29, 32, 49, 73, 78, 87, 88, 100, 107], true]
];
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.4"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4"/></svg>';
const AUDIO_CACHE = "hifz-audio-v1";
const ambOn = new Set();
const eqBlocked = new Set();
let recitersProbed = false, currentUrl = "", currentIsBlob = false, currentBlobUrl = "", triedAlt = false, pendingSeek = 0, audioChain = null;

function audioUrl(n, value) {
  if (String(value).startsWith("mq:")) { const r = MQ.get(value); return r ? r.server + String(n).padStart(3, "0") + ".mp3" : ""; }
  return "https://cdn.islamic.network/quran/audio-surah/128/" + encodeURIComponent(value) + "/" + Number(n) + ".mp3";
}
function reciterHas(value, n) {
  if (!String(value).startsWith("mq:")) return true;
  const r = MQ.get(value); return !!r && (!r.surahs || r.surahs.has(Number(n)));
}
function formatTime(s) { if (!Number.isFinite(s)) return "0:00"; return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"); }
function formatSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }

function setPlaying(flag) {
  if (flag && !audioPlaying) listenSince = Date.now(); else if (!flag && audioPlaying) flushListen();
  audioPlaying = flag;
  $("audioPlay").innerHTML = flag ? ICON_PAUSE : ICON_PLAY;
  $("audioPlay").setAttribute("aria-label", flag ? "Pause" : "Play");
  document.body.classList.toggle("is-playing", flag);
  if ("mediaSession" in navigator) { try { navigator.mediaSession.playbackState = flag ? "playing" : "paused"; } catch (_) {} }
  syncAmbience();
  document.dispatchEvent(new CustomEvent("nurplaystate"));
  if (flag) startGlow(); else glowReset();
  if (window.syncReadPlay) window.syncReadPlay();
}

/* ----- reciters ----- */
function buildReciters() {
  const sel = $("audioReciter");
  sel.replaceChildren(...RECITERS.map(([id, name]) => { const o = document.createElement("option"); o.value = id; o.textContent = name; return o; }));
  STATIC_MQ.forEach(([v, name, server, surahs, plain]) => {
    MQ.set(v, { server, surahs: surahs ? new Set(surahs) : null, plain });
    const o = document.createElement("option"); o.value = v; o.textContent = name; sel.append(o);
  });
  const saved = cache.get("reciter");
  if (saved && [...sel.options].some(o => o.value === saved)) sel.value = saved;
}
function ensureReciterOption(item) {
  const sel = $("audioReciter");
  if (![...sel.options].some(o => o.value === item.reciter)) { const o = document.createElement("option"); o.value = item.reciter; o.textContent = item.label || item.reciter; sel.append(o); }
  if (String(item.reciter).startsWith("mq:") && !MQ.has(item.reciter)) MQ.set(item.reciter, { server: item.key.slice(0, item.key.lastIndexOf("/") + 1), surahs: null });
}
/* The MP3Quran library adds 200+ more reciters (Hafs). Not every reciter has all 114 Surahs. */
async function loadMp3Quran() {
  if (mqLoaded || !navigator.onLine) return;
  if (window.Premium && !Premium.can("fullLibrary")) { safeText($("audioStatus"), "Plus unlocks 200+ more reciters."); return; }
  mqLoaded = true;
  try {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch("https://www.mp3quran.net/api/v3/reciters?language=eng&rewaya=1", { signal: ctl.signal });
    clearTimeout(timer);
    if (!r.ok) throw Error("HTTP " + r.status);
    const data = await r.json();
    const sel = $("audioReciter"), have = new Set([...sel.options].map(o => o.value)), items = [];
    for (const rc of data.reciters || []) {
      const moshaf = (rc.moshaf || []).filter(m => m.server && /^https:/.test(m.server));
      for (const m of moshaf) {
        const surahs = new Set(String(m.surah_list || "").split(",").map(Number).filter(Boolean));
        if (!surahs.size) continue;
        let label = String(rc.name || "").trim();
        const kind = String(m.name || "").split(" - ").pop().trim();
        if (moshaf.length > 1 && kind) label += " · " + kind;
        if (surahs.size < 114) label += " (" + surahs.size + " Surahs)";
        const value = "mq:" + rc.id + ":" + m.id;
        MQ.set(value, { server: m.server.endsWith("/") ? m.server : m.server + "/", surahs });
        items.push([value, label]);
      }
    }
    items.sort((a, b) => a[1].localeCompare(b[1]));
    items.forEach(([v, l]) => { if (!have.has(v)) { const o = document.createElement("option"); o.value = v; o.textContent = l; sel.append(o); } });
    const saved = cache.get("reciter");
    if (saved && [...sel.options].some(o => o.value === saved)) sel.value = saved;
    if (window.rebuildAudioSurahs) rebuildAudioSurahs();
    if (items.length) safeText($("audioStatus"), items.length + " more reciters added. Open the reciter list and use search.");
  } catch (e) { mqLoaded = false; console.warn("MP3Quran list unavailable", e); }
}
/* Quietly disable reciters whose full-Surah file does not exist on the CDN. */
async function probeReciters() {
  if (recitersProbed || !navigator.onLine) return; recitersProbed = true;
  const sel = $("audioReciter");
  for (const [id] of RECITERS) {
    try {
      const r = await fetch(audioUrl(1, id), { method: "HEAD" });
      if (r.status === 404 || r.status === 403) {
        const o = [...sel.options].find(x => x.value === id);
        if (o) { o.disabled = true; o.textContent += " (unavailable)"; }
        if (sel.value === id) sel.value = "ar.alafasy";
      }
    } catch (_) { break; }
  }
}

/* ----- visualiser bars + lock-screen controls ----- */
function buildEq() {
  const eq = $("audioEq"); if (!eq) return;
  for (let i = 0; i < 30; i++) {
    const b = document.createElement("i");
    b.style.setProperty("--i", i);
    b.style.setProperty("--h", (0.35 + Math.random() * 0.65).toFixed(2));
    b.style.setProperty("--d", (0.7 + Math.random() * 0.9).toFixed(2) + "s");
    eq.append(b);
  }
}
function updateMediaSession() {
  if (!("mediaSession" in navigator) || !audioSurah || typeof MediaMetadata === "undefined") return;
  try {
    const sel = $("audioReciter");
    navigator.mediaSession.metadata = new MediaMetadata({ title: audioSurah.englishName + " • " + audioSurah.name, artist: sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : "", album: "Nur-l-Qur'an", artwork: [{ src: new URL("./icon-192.png", location.href).href, sizes: "192x192", type: "image/png" }, { src: new URL("./icon-512.png", location.href).href, sizes: "512x512", type: "image/png" }] });
    navigator.mediaSession.setActionHandler("play", () => audioEl.play());
    navigator.mediaSession.setActionHandler("pause", () => audioEl.pause());
    navigator.mediaSession.setActionHandler("previoustrack", () => playAudioIndex((audioSurah ? audioSurah.number : 1) - 2, -1));
    navigator.mediaSession.setActionHandler("nexttrack", () => playAudioIndex(audioSurah ? audioSurah.number : 0));
    navigator.mediaSession.setActionHandler("seekbackward", () => skipAudio(-15));
    navigator.mediaSession.setActionHandler("seekforward", () => skipAudio(15));
  } catch (_) {}
}

/* ----- sound enhancer (equalizer chain) ----- */
const PRESETS = {
  natural: { hp: 40, low: 0, mud: 0, pres: 0, air: 0, thr: -20, ratio: 2, gain: 1 },
  studio: { hp: 45, low: 3.5, mud: -2.5, pres: 3, air: 3.5, thr: -22, ratio: 3, gain: 1.05 },
  voice: { hp: 80, low: -1, mud: -3.5, pres: 4.5, air: 2, thr: -22, ratio: 3, gain: 1.05 },
  bass: { hp: 35, low: 7, mud: -1, pres: 1, air: 1.5, thr: -20, ratio: 2.5, gain: 0.95 },
  night: { hp: 60, low: 2, mud: -1, pres: 0, air: -4, thr: -28, ratio: 6, gain: 1.4 }
};
function buildChain(ctx) {
  const f = (type, freq, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = freq; if (q) n.Q.value = q; return n; };
  const hp = f("highpass", 40), low = f("lowshelf", 110), mud = f("peaking", 300, 1), pres = f("peaking", 3200, 1), air = f("highshelf", 9000);
  const comp = ctx.createDynamicsCompressor(), out = ctx.createGain();
  hp.connect(low); low.connect(mud); mud.connect(pres); pres.connect(air); air.connect(comp); comp.connect(out); const vol = ctx.createGain(); out.connect(vol); vol.connect(ctx.destination);
  const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.6; comp.connect(an); /* listen-only tap for the glow */
  return { input: hp, hp, low, mud, pres, air, comp, out, vol, an };
}
/* Voice-reactive glow: loudness drives how bright the background is, the voice's "brightness" (spectral
   centroid, a good stand-in for pitch) shifts its colour. Runs only while audio plays, tab visible. */
let glowRaf = 0, glowLast = 0, glowBins = null;
const glowOn = () => { const t = $("glowToggle"); return (!t || t.checked) && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); };
let glowEnergy = 0.4, glowPitch = 0.3;
function glowFrame(t) {
  glowRaf = 0;
  if (!audioPlaying || document.hidden || !glowOn()) { glowReset(); return; }
  glowRaf = requestAnimationFrame(glowFrame);
  if (t - glowLast < 40) return; glowLast = t;
  let energy, pitch;
  const live = audioChain && audioChain.an && audioEl && audioEl._eq;
  if (live) {
    /* Real: read the voice. Loudness drives brightness; spectral centroid (a stand-in for pitch) shifts colour. */
    const an = audioChain.an; if (!glowBins || glowBins.length !== an.frequencyBinCount) glowBins = new Uint8Array(an.frequencyBinCount);
    an.getByteFrequencyData(glowBins);
    let sum = 0, wsum = 0; const n = glowBins.length;
    for (let i = 2; i < n; i++) { const v = glowBins[i]; sum += v; wsum += v * i; }
    energy = Math.min(1, sum / (n * 110)); pitch = Math.max(0, Math.min(1, ((sum > 0 ? wsum / sum / n : 0) - 0.02) / 0.2));
  } else {
    /* Some reciter servers forbid browsers from reading their audio, so a web page cannot measure it.
       Until the native app, use a soft, natural-looking pulse instead of leaving the glow flat. */
    const s = t / 1000;
    energy = 0.5 + 0.28 * Math.sin(s * 2.1) + 0.14 * Math.sin(s * 5.3 + 1) + 0.08 * Math.sin(s * 11.7);
    pitch = 0.5 + 0.35 * Math.sin(s * 0.45);
    energy = Math.max(0, Math.min(1, energy)); pitch = Math.max(0, Math.min(1, pitch));
  }
  const amb = document.querySelector(".ambient"); if (!amb) return;
  glowEnergy += (energy - glowEnergy) * 0.45; glowPitch += (pitch - glowPitch) * 0.25;
  amb.style.setProperty("--energy", glowEnergy.toFixed(3)); amb.style.setProperty("--pitch", glowPitch.toFixed(3));
}
function glowReset() { const amb = document.querySelector(".ambient"); if (amb) { amb.classList.remove("reactive"); amb.style.removeProperty("--energy"); amb.style.removeProperty("--pitch"); } }
function startGlow() {
  if (glowRaf || !glowOn()) return;
  const amb = document.querySelector(".ambient"); if (amb) amb.classList.add("reactive");
  glowRaf = requestAnimationFrame(glowFrame);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && audioPlaying) startGlow(); });
function applyPreset(name) {
  const p = PRESETS[name]; if (!p || !audioChain) return;
  audioChain.hp.frequency.value = p.hp; audioChain.low.gain.value = p.low; audioChain.mud.gain.value = p.mud;
  audioChain.pres.gain.value = p.pres; audioChain.air.gain.value = p.air;
  audioChain.comp.threshold.value = p.thr; audioChain.comp.ratio.value = p.ratio; audioChain.out.gain.value = p.gain;
}
function attachChain(el) {
  const ctx = window.Ambience && window.Ambience.context(); if (!ctx) return false;
  if (!audioChain) audioChain = buildChain(ctx);
  try { ctx.createMediaElementSource(el).connect(audioChain.input); el._eq = true; return true; } catch (_) { return false; }
}
function bindAudio(el) {
  el.addEventListener("timeupdate", () => {
    if (el !== audioEl || !Number.isFinite(el.duration) || el.duration <= 0) return;
    const p = el.currentTime / el.duration;
    $("audioSeek").style.setProperty("--p", (p * 100) + "%");
    safeText($("audioCurrentTime"), formatTime(el.currentTime)); safeText($("audioDuration"), formatTime(el.duration));
    if (!audioSeeking) $("audioSeek").value = String(Math.round(p * 1000));
  });
  el.addEventListener("play", () => { if (el === audioEl) setPlaying(true); });
  el.addEventListener("pause", () => { if (el === audioEl) setPlaying(false); });
  el.addEventListener("ended", () => {
    if (el !== audioEl) return;
    setPlaying(false);
    if ($("audioRepeat").checked) { el.currentTime = 0; playLoadedAudio(); return; }
    if (window.queueNext && window.queueNext()) return;
    if ($("audioAutoNext").checked && audioSurah && audioSurah.number < 114) { playAudioIndex(audioSurah.number); return; }
    safeText($("audioStatus"), "Surah finished."); renderPlaylist();
  });
  el.addEventListener("error", () => {
    if (el !== audioEl || !el.getAttribute("src")) return;
    if (el._eq && el.crossOrigin === "anonymous" && !currentIsBlob) {
      try { eqBlocked.add(new URL(currentUrl).host); } catch (_) {}
      safeText($("audioStatus"), "The sound enhancer isn't available for this reciter's server. Playing normally.");
      if (audioSurah) loadAudioSurah(audioSurah.number, true);
      return;
    }
    const sel = $("audioReciter"), failed = sel.value, rec = MQ.get(failed);
    if (rec && rec.plain && !triedAlt && audioSurah) {
      triedAlt = true; el.src = rec.server + Number(audioSurah.number) + ".mp3"; el.load(); return;
    }
    if (!navigator.onLine) { safeText($("audioStatus"), "You're offline. Save Surahs while online to listen offline."); return; }
    if (failed !== "ar.alafasy" && audioSurah) {
      const o = [...sel.options].find(x => x.value === failed);
      if (o) { o.disabled = true; if (!/unavailable/.test(o.textContent)) o.textContent += " (unavailable)"; }
      sel.value = "ar.alafasy"; cache.set("reciter", "ar.alafasy");
      safeText($("audioStatus"), "That recording isn't available right now. Switched to Mishary Alafasy.");
      loadAudioSurah(audioSurah.number, true);
      return;
    }
    safeText($("audioStatus"), "This recording could not be loaded. Check your connection and try again.");
  });
}
function freshAudio(cors) {
  const old = audioEl;
  try { old.pause(); old.removeAttribute("src"); old.load(); } catch (_) {}
  const el = document.createElement("audio");
  el.id = "surahAudio"; el.preload = "metadata"; if (cors) el.crossOrigin = "anonymous";
  old.replaceWith(el); audioEl = el; bindAudio(el); applySpeed();
  return el;
}
function prepareElement(isBlob, url) {
  const preset = $("soundPreset").value, wantEq = preset !== "off";
  let host = ""; try { host = new URL(url).host; } catch (_) {}
  const eqOk = wantEq && (isBlob || !eqBlocked.has(host));
  if (!eqOk) { if (audioEl._eq || audioEl.crossOrigin) freshAudio(false); return; }
  if (!audioEl._eq || (!isBlob && audioEl.crossOrigin !== "anonymous")) { freshAudio(!isBlob); attachChain(audioEl); }
  applyPreset(preset);
}

/* ----- offline saving ----- */
function offlineIndex() { try { return JSON.parse(cache.get("offline-index") || "[]"); } catch (_) { return []; } }
function saveIndex(list) { cache.set("offline-index", JSON.stringify(list)); }
async function cachedBlobUrl(url) {
  if (!("caches" in window) || !url) return null;
  const r = await caches.match(url, { cacheName: AUDIO_CACHE });
  return r ? URL.createObjectURL(await r.blob()) : null;
}
function refreshSaveButton() {
  const btn = $("saveOffline"); if (!btn) return;
  const saved = offlineIndex().some(x => x.key === currentUrl);
  btn.textContent = saved ? "Saved offline · Remove" : "Save for offline";
  btn.disabled = !audioSurah;
}
async function downloadCurrent() {
  if (!audioSurah || !currentUrl) { safeText($("audioStatus"), "Choose a Surah first."); return; }
  const url = currentUrl, btn = $("saveOffline"), list = offlineIndex();
  if (list.some(x => x.key === url)) { const it = list.find(x => x.key === url); confirmRemoveSaved(it); return; }
  if (window.Premium && !Premium.allow("offline", list.length)) return;
  if (!navigator.onLine) { safeText($("audioStatus"), "You're offline. Connect to the internet to save this Surah."); return; }
  const sel = $("audioReciter"), label = sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : "Reciter";
  btn.disabled = true;
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const resp = await fetch(url, { mode: "cors" });
    if (!resp.ok) throw Error("HTTP " + resp.status);
    const total = Number(resp.headers.get("content-length")) || 0, chunks = []; let got = 0;
    if (resp.body && resp.body.getReader) {
      const reader = resp.body.getReader();
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        chunks.push(value); got += value.length;
        btn.textContent = total ? "Saving " + Math.round(got / total * 100) + "%" : "Saving " + formatSize(got);
      }
    } else { chunks.push(new Uint8Array(await resp.arrayBuffer())); got = chunks[0].length; }
    const blob = new Blob(chunks, { type: "audio/mpeg" });
    const c = await caches.open(AUDIO_CACHE);
    await c.put(url, new Response(blob, { headers: { "Content-Type": "audio/mpeg" } }));
    /* Prove it really landed on the phone: read it back before telling you it is saved. */
    const check = await c.match(url); const back = check ? await check.blob() : null;
    if (!back || back.size !== blob.size) { try { await c.delete(url); } catch (_) {} throw Error("the phone did not keep the file (storage may be full)"); }
    const next = offlineIndex().filter(x => x.key !== url);
    next.push({ key: url, surah: audioSurah.number, name: audioSurah.englishName, ar: audioSurah.name, reciter: sel.value, label, size: blob.size, ts: Date.now() });
    saveIndex(next);
    safeText($("audioStatus"), "Saved for offline listening (" + formatSize(blob.size) + ").");
  } catch (e) {
    console.warn("Offline save failed", e);
    safeText($("audioStatus"), e instanceof TypeError ? "This reciter's server doesn't allow saving offline. Try another reciter." : "Could not save: " + (e && e.message ? e.message : "unknown error"));
  }
  btn.disabled = false; refreshSaveButton(); renderDownloads();
}
function confirmRemoveSaved(item) {
  const name = item ? item.name + (item.label ? " \u00B7 " + String(item.label).replace(/ \(\d+ Surahs\)$/, "") : "") : "this recitation";
  if (window.confirmAction) confirmAction("Remove from offline?", name + " will be deleted from this phone (" + formatSize((item && item.size) || 0) + "). You can save it again anytime.", "Remove", () => removeSaved(item.key));
  else removeSaved(item.key);
}
async function removeSaved(key) {
  try { const c = await caches.open(AUDIO_CACHE); await c.delete(key); } catch (_) {}
  saveIndex(offlineIndex().filter(x => x.key !== key));
  refreshSaveButton(); renderDownloads();
}
let reciterPhotos = {};
fetch("./reciters/photos.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.photos) { reciterPhotos = j.photos; renderDownloads(); document.dispatchEvent(new CustomEvent("reciterphotos")); } }).catch(() => {});
window.reciterPhoto = value => reciterPhotos[value] || "";
function reciterInitials(label) {
  const w = String(label || "").replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean);
  return ((w[0] || "?")[0] + ((w[1] || "")[0] || "")).toUpperCase();
}
async function pruneMissing() {
  if (!("caches" in window)) return false;
  try {
    const c = await caches.open(AUDIO_CACHE), list = offlineIndex(), keep = [];
    for (const x of list) { if (await c.match(x.key)) keep.push(x); }
    if (keep.length !== list.length) { saveIndex(keep); return true; }
  } catch (_) {}
  return false;
}
let pruned = false;
async function renderDownloads() {
  const root = $("offlineList"); if (!root) return;
  if (!pruned) { pruned = true; if (await pruneMissing()) { refreshSaveButton(); } }
  const all = offlineIndex().sort((a, b) => b.ts - a.ts);
  let search = $("offlineSearch");
  if (!search) {
    search = document.createElement("input"); search.id = "offlineSearch"; search.type = "search"; search.className = "search-input"; search.placeholder = "Search saved recitations"; search.setAttribute("aria-label", "Search saved recitations"); search.hidden = true;
    search.addEventListener("input", () => renderDownloads());
    root.parentNode.insertBefore(search, root);
    root.classList.add("offline-scroll");
  }
  search.hidden = all.length < 6;
  const q = search.hidden ? "" : search.value.trim().toLowerCase();
  const list = q ? all.filter(x => [x.name, x.ar, x.label, String(x.surah)].some(v => String(v || "").toLowerCase().includes(q))) : all;
  root.replaceChildren();
  const used = all.reduce((a, x) => a + (x.size || 0), 0);
  safeText($("offlineInfo"), all.length ? all.length + " saved \u00B7 " + formatSize(used) + " on this phone. Plays without internet." : "Nothing saved yet. Open a Surah and tap Save for offline.");
  if (all.length && !list.length) { const p = document.createElement("p"); p.className = "subtle"; p.textContent = "No saved recitation matches \u201C" + q + "\u201D."; root.append(p); }
  list.forEach(item => {
    const row = document.createElement("div"); row.className = "playlist-item";
    const av = document.createElement("span"); av.className = "rc-avatar"; av.textContent = reciterInitials(item.label); av.setAttribute("aria-hidden", "true");
    { const u = reciterPhotos[item.reciter]; if (u) { const im = new Image(); im.onload = () => { av.style.backgroundImage = "url(\"" + u.replace(/"/g, "%22") + "\")"; av.textContent = ""; }; im.src = u; } }
    const label = document.createElement("span"); label.className = "offline-label"; label.textContent = item.surah + ". " + item.name + " \u00B7 " + String(item.label || "").replace(/ \(\d+ Surahs\)$/, "") + " \u00B7 " + formatSize(item.size || 0);
    const box = document.createElement("span"); box.className = "item-actions";
    const play = document.createElement("button"); play.type = "button"; play.textContent = "\u25B6\uFE0E"; play.setAttribute("aria-label", "Play " + item.name);
    play.addEventListener("click", () => { $("audioSurah").value = String(item.surah); loadAudioSurah(item.surah, true, item); });
    const del = document.createElement("button"); del.type = "button"; del.className = "ghost"; del.textContent = "\u2715"; del.setAttribute("aria-label", "Remove " + item.name);
    del.addEventListener("click", () => confirmRemoveSaved(item));
    box.append(play, del); row.append(av, label, box); root.append(row);
  });
}

/* ----- background ambience ----- */
function syncAmbience() {
  if (!window.Ambience) return;
  const follow = $("ambFollow") && $("ambFollow").checked;
  window.Ambience.apply([...ambOn], ambOn.size > 0 && (!follow || audioPlaying));
}
function addExtraAmbTiles() {
  const first = document.querySelector("[data-amb]"); if (!first || !window.Ambience) return;
  Ambience.extra.forEach(x => {
    if (document.querySelector('[data-amb="' + x.name + '"]')) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "amb"; b.dataset.amb = x.name; b.setAttribute("aria-pressed", "false");
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h3l2-6 4 12 3-9 2 3h4"/></svg>'; b.append(document.createTextNode(x.label));
    first.parentNode.append(b);
    b.addEventListener("click", () => { const k = b.dataset.amb; if (ambOn.has(k)) ambOn.delete(k); else ambOn.add(k); refreshAmbTiles(); syncAmbience(); });
  });
}
document.addEventListener("ambiencemanifest", addExtraAmbTiles);
function refreshAmbTiles() { document.querySelectorAll("[data-amb]").forEach(b => b.setAttribute("aria-pressed", ambOn.has(b.dataset.amb) ? "true" : "false")); }
function wireAmbience() {
  document.querySelectorAll("[data-amb]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.amb;
    if (!ambOn.has(k) && window.Premium && !Premium.allow("ambience", { name: k, active: [...ambOn] })) return;
    if (!window.Ambience || !window.Ambience.context()) { safeText($("audioStatus"), "Background sounds aren't available right now."); return; }
    if (ambOn.has(k)) ambOn.delete(k); else ambOn.add(k);
    refreshAmbTiles(); syncAmbience();
  }));
  const vol = $("ambVolume");
  const paint = () => vol.style.setProperty("--p", vol.value + "%");
  const saved = cache.get("opt-ambVolume"); if (saved !== null) vol.value = saved;
  if (window.Ambience) window.Ambience.setVolume(Number(vol.value) / 100);
  paint();
  vol.addEventListener("input", () => { paint(); if (window.Ambience) window.Ambience.setVolume(Number(vol.value) / 100); cache.set("opt-ambVolume", vol.value); });
  $("ambFollow").addEventListener("change", syncAmbience);
}

/* ----- loading and playing ----- */
async function loadAudioSurah(n, autoplay = false, saved = null) {
  window.resumePending = null;
  const sel = $("audioReciter");
  if (saved) { ensureReciterOption(saved); sel.value = saved.reciter; }
  const reciterValue = sel.value;
  if (!saved && !reciterHas(reciterValue, n)) {
    const label = sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.replace(/ \(\d+ Surahs\)$/, "") : "This reciter";
    safeText($("audioStatus"), label + " has not recorded this Surah. Pick another Surah or reciter.");
    if (lastReciter) sel.value = lastReciter;
    return;
  }
  lastReciter = reciterValue;
  document.dispatchEvent(new CustomEvent("reciterchange"));
  stopSurahAudio();
  const generation = ++audioLoadGeneration;
  audioSurah = surahs.find(s => s.number === Number(n)); if (!audioSurah) return;
  audioIndex = Number(n) - 1;
  safeText($("audioStatus"), "Loading recitation…");
  safeText($("audioNowTitle"), audioSurah.englishName + " • " + audioSurah.name);
  safeText($("audioNowMeta"), sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : "Complete Surah");
  safeText($("playlistTitle"), "Nearby Surahs");
  safeText($("audioCurrentTime"), "0:00"); safeText($("audioDuration"), "0:00");
  $("audioSeek").value = "0"; $("audioSeek").style.setProperty("--p", "0%");
  renderPlaylist(); updateMediaSession();
  const url = saved ? saved.key : audioUrl(n, reciterValue);
  currentUrl = url; triedAlt = false;
  let blobUrl = null;
  try { blobUrl = await cachedBlobUrl(url); } catch (_) {}
  if (generation !== audioLoadGeneration) { if (blobUrl) URL.revokeObjectURL(blobUrl); return; }
  if (!blobUrl && !navigator.onLine) {
    safeText($("audioStatus"), "You're offline and this Surah isn't saved on your phone. Save it while online to listen offline.");
    refreshSaveButton(); return;
  }
  if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
  currentBlobUrl = blobUrl || ""; currentIsBlob = !!blobUrl;
  prepareElement(currentIsBlob, url);
  let started = false;
  audioEl.oncanplay = () => {
    if (generation !== audioLoadGeneration || started) return;
    if (pendingSeek) { audioEl.currentTime = pendingSeek; pendingSeek = 0; }
    safeText($("audioStatus"), currentIsBlob ? "Playing from your saved copy. No internet needed." : "Ready. Complete Surah, continuous recitation.");
    if (autoplay) { started = true; playLoadedAudio(); }
  };
  audioEl.src = blobUrl || url;
  applySpeed();
  audioEl.load();
  refreshSaveButton();
}
function renderPlaylist() {
  const root = $("audioPlaylist"); root.replaceChildren();
  const current = audioSurah ? audioSurah.number : 1;
  for (let n = Math.max(1, current - 2); n <= Math.min(114, current + 2); n++) {
    const s = surahs.find(x => x.number === n); if (!s) continue;
    const row = document.createElement("div"); row.className = "playlist-item" + (n === current ? " active" : "");
    const label = document.createElement("span"); label.textContent = n + ". " + s.englishName + " — " + s.name;
    const play = document.createElement("button"); play.textContent = "\u25B6\uFE0E"; play.setAttribute("aria-label", "Play " + s.englishName);
    play.addEventListener("click", () => { $("audioSurah").value = String(n); loadAudioSurah(n, true); });
    row.append(label, play); root.append(row);
  }
}
function playLoadedAudio() {
  if (window.Ambience) window.Ambience.context();
  const ctx = window.Ambience && window.Ambience.context(); if (ctx && ctx.state === "suspended") { try { ctx.resume(); } catch (_) {} }
  audioEl.play().then(() => setPlaying(true)).catch(() => safeText($("audioStatus"), "Tap play again when the recording is ready."));
}
function playAudioIndex(i, step = 1) {
  let n = Math.max(1, Math.min(114, i + 1)), guard = 0;
  const rv = $("audioReciter").value;
  while (!reciterHas(rv, n) && guard++ < 114) { n += step; if (n < 1 || n > 114) { safeText($("audioStatus"), "No more Surahs from this reciter in that direction."); return; } }
  $("audioSurah").value = String(n); loadAudioSurah(n, true);
}
function skipAudio(sec) { if (Number.isFinite(audioEl.duration)) audioEl.currentTime = Math.max(0, Math.min(audioEl.duration, audioEl.currentTime + sec)); }
function stopSurahAudio() {
  audioLoadGeneration++; audioEl.oncanplay = null; audioEl.pause(); audioEl.removeAttribute("src"); audioEl.load();
  setPlaying(false);
}
function toggleAudio() {
  if (window.Ambience) window.Ambience.context();
  if (window.resumePending) { const l = window.resumePending; window.resumePending = null; pendingSeek = l.t || 0; loadAudioSurah(l.n, true, { reciter: l.reciter, label: l.label, key: l.key }); return; }
  if (!audioSurah) { loadAudioSurah($("audioSurah").value, true); return; }
  if (audioEl.paused) playLoadedAudio(); else { audioEl.pause(); setPlaying(false); }
}
$("audioSeek").addEventListener("pointerdown", () => audioSeeking = true);
$("audioSeek").addEventListener("pointerup", () => audioSeeking = false);
$("audioSeek").addEventListener("change", () => audioSeeking = false);
$("audioSeek").addEventListener("input", () => {
  audioSeeking = true; $("audioSeek").style.setProperty("--p", (Number($("audioSeek").value) / 10) + "%");
  if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) audioEl.currentTime = Number($("audioSeek").value) / 1000 * audioEl.duration;
});
bindAudio(audioEl);

/* ---------- wiring ---------- */
$("hifzSurah").addEventListener("change", e => { cache.set("sel-hifzSurah", e.target.value); openHifzSurah(e.target.value); });
$("readSurah").addEventListener("change", e => { cache.set("sel-readSurah", e.target.value); openReaderSurah(e.target.value); });
$("audioSurah").addEventListener("change", e => { if (window.leaveQueue) leaveQueue(); cache.set("sel-audioSurah", e.target.value); loadAudioSurah(e.target.value); });
$("audioReciter").addEventListener("change", () => {
  cache.set("reciter", $("audioReciter").value);
  const rv = $("audioReciter").value;
  if (window.rebuildAudioSurahs) rebuildAudioSurahs();
  if (audioSurah && reciterHas(rv, audioSurah.number)) { const resume = !audioEl.paused; loadAudioSurah(audioSurah.number, resume); }
  else if (audioSurah) safeText($("audioStatus"), "This reciter hasn't recorded " + audioSurah.englishName + ". Pick one of their Surahs below.");
});

$("memorizeMode").addEventListener("click", () => { $("memorizeMode").classList.add("selected"); $("followMode").classList.remove("selected"); $("hideText").checked = true; cache.set("opt-hideText", "1"); paintAll(); });
$("followMode").addEventListener("click", () => { $("followMode").classList.add("selected"); $("memorizeMode").classList.remove("selected"); $("hideText").checked = false; cache.set("opt-hideText", "0"); paintAll(); });
$("hideText").addEventListener("change", () => { $("memorizeMode").classList.toggle("selected", $("hideText").checked); $("followMode").classList.toggle("selected", !$("hideText").checked); paintAll(); });
$("showHifzText").addEventListener("click", () => { $("hideText").checked = !$("hideText").checked; cache.set("opt-hideText", $("hideText").checked ? "1" : "0"); $("showHifzText").textContent = $("hideText").checked ? "Reveal text" : "Hide text again"; paintAll(); });
$("startHifz").addEventListener("click", startListening);
$("stopHifz").addEventListener("click", stopListening);
if ($("skipHifz")) $("skipHifz").addEventListener("click", skipWord);
if ($("restartHifz")) $("restartHifz").addEventListener("click", restartSurah);
$("hifzMushaf").addEventListener("click", e => {
  const el = e.target.closest && e.target.closest(".mushaf-word");
  if (el) jumpTo(Number(el.dataset.index));
});
if ($("matchMode")) $("matchMode").addEventListener("change", () => {
  cache.set("matchMode", $("matchMode").value);
  const label = { strict: "Strict", balanced: "Balanced", lenient: "Forgiving" }[$("matchMode").value];
  safeText($("hifzStatus"), "Recognition strictness: " + label + ".");
});
if ($("recLang")) $("recLang").addEventListener("change", () => {
  cache.set("recLang", $("recLang").value); refreshLocal();
  if (listening) { safeText($("hifzStatus"), "Switching microphone accent…"); respawn(); }
});
$("translationToggle").addEventListener("change", () => document.querySelectorAll(".translation").forEach(p => p.hidden = !$("translationToggle").checked));
$("readerLarge").addEventListener("change", e => document.body.classList.toggle("large-arabic", e.target.checked));
$("readerTop").addEventListener("click", () => $("readerMushaf").scrollIntoView({ behavior: "smooth", block: "start" }));
$("namesSearch").addEventListener("input", e => {
  const q = e.target.value.toLowerCase().trim();
  renderNames(namesOfAllah.filter(n => [n.arabic, n.transliteration, n.meaning, n.info].some(v => String(v || "").toLowerCase().includes(q))));
});
$("audioPlay").addEventListener("click", toggleAudio);
$("audioPrev").addEventListener("click", () => { if (audioEl && audioEl.currentTime > 4) { audioEl.currentTime = 0; return; } if (window.queuePrev && window.queuePrev()) return; playAudioIndex((audioSurah ? audioSurah.number : 1) - 2, -1); });
$("audioNext").addEventListener("click", () => { if (window.queueNext && window.queueNext()) return; playAudioIndex(audioSurah ? audioSurah.number : 0); });
window.addEventListener("pagehide", () => { stopListening(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden && listening) { stopListening(); safeText($("hifzStatus"), "Listening paused because you left this page."); }
});

/* ---------- install as app (PWA) ---------- */
let deferredInstallPrompt = null;
function setupPwa() {
  if ("serviceWorker" in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloaded) return;
      if (listening || audioPlaying) { window.dispatchEvent(new Event("updatepending")); return; }
      reloaded = true; location.reload();
    });
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(err => console.warn("Offline shell registration failed", err)));
  }
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const button = $("appInstallBtn"), tip = $("installTip");
  if (standalone) { if (button) button.hidden = true; return; }
  const askInstall = async () => {
    if (!deferredInstallPrompt) { safeText($("hifzStatus"), "To install: open Chrome's menu, then choose Install app."); return; }
    deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null;
    if (button) button.hidden = true; if (tip) tip.hidden = true;
  };
  if (tip && cache.get("tipDismissed") !== "1") tip.hidden = false;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstallPrompt = e; if (button) button.hidden = false; });
  if (button) button.addEventListener("click", askInstall);
  if ($("tipInstall")) $("tipInstall").addEventListener("click", askInstall);
  if ($("tipClose")) $("tipClose").addEventListener("click", () => { tip.hidden = true; cache.set("tipDismissed", "1"); });
  window.addEventListener("appinstalled", () => { if (button) button.hidden = true; if (tip) tip.hidden = true; deferredInstallPrompt = null; });
}
/* ---------- app-style pickers, sheets and shell ---------- */
const CHECK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CHEVRON_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const sheetStack = [];
function openSheet(root) {
  if (sheetStack.includes(root)) return;
  root.hidden = false; sheetStack.push(root);
  try { history.pushState({ sheet: 1 }, "", location.href); } catch (_) {}
  document.documentElement.classList.add("sheet-open");
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("open")));
}
function hideSheet(root) {
  root.classList.remove("open");
  const i = sheetStack.indexOf(root); if (i >= 0) sheetStack.splice(i, 1);
  if (!sheetStack.length) document.documentElement.classList.remove("sheet-open");
  setTimeout(() => { if (!root.classList.contains("open")) root.hidden = true; }, 320);
}
function closeSheet(root) {
  if (sheetStack[sheetStack.length - 1] === root) {
    try { history.back(); setTimeout(() => { if (sheetStack.includes(root)) hideSheet(root); }, 450); return; } catch (_) {}
  }
  hideSheet(root);
}
window.addEventListener("popstate", () => { const top = sheetStack[sheetStack.length - 1]; if (top) hideSheet(top); else routeFromHash(); });
window.addEventListener("pageshow", () => { if (!sheetStack.length) document.documentElement.classList.remove("sheet-open"); });
document.querySelectorAll(".sheet-root").forEach(root => root.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(root); }));
document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll(".sheet-root.open").forEach(closeSheet); });
function openPicker(sel, row) {
  const root = $("pickerSheet"), list = $("pickerList"), search = $("pickerSearch");
  const lead = row.querySelector("span");
  safeText($("pickerTitle"), lead && lead.firstChild ? lead.firstChild.textContent.trim() : "Choose");
  const opts = [...sel.options];
  search.hidden = opts.length <= 20; search.value = "";
  const render = q => {
    list.replaceChildren();
    const needle = (q || "").toLowerCase().trim();
    opts.filter(o => !needle || o.textContent.toLowerCase().includes(needle)).forEach(o => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "sheet-item"; b.setAttribute("role", "option");
      b.setAttribute("aria-selected", o.value === sel.value ? "true" : "false"); b.disabled = o.disabled;
      const t = document.createElement("span"); t.textContent = o.textContent;
      b.append(t); b.insertAdjacentHTML("beforeend", CHECK_ICON);
      b.addEventListener("click", () => { if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event("change", { bubbles: true })); } closeSheet(root); });
      list.append(b);
    });
  };
  render("");
  search.oninput = () => render(search.value);
  openSheet(root);
  setTimeout(() => { const cur = list.querySelector('[aria-selected="true"]'); if (cur) cur.scrollIntoView({ block: "center" }); }, 80);
}
function enhanceSelect(sel) {
  const row = sel.closest(".row"); if (!row) return;
  const pick = document.createElement("span"); pick.className = "picker";
  const val = document.createElement("span"); val.className = "picker-value";
  pick.append(val); pick.insertAdjacentHTML("beforeend", CHEVRON_ICON);
  sel.insertAdjacentElement("afterend", pick);
  sel.classList.add("native-hidden"); sel.tabIndex = -1;
  const sync = () => { const o = sel.selectedOptions && sel.selectedOptions[0]; val.textContent = o ? o.textContent : ""; };
  const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(sel, "value", { get() { return d.get.call(sel); }, set(v) { d.set.call(sel, v); sync(); }, configurable: true });
  sel.addEventListener("change", sync);
  new MutationObserver(sync).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true });
  sync();
  row.addEventListener("click", () => openPicker(sel, row));
  row.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPicker(sel, row); } });
}
if (typeof HTMLSelectElement !== "undefined") document.querySelectorAll(".row[data-picker] select").forEach(enhanceSelect);
$("aboutBtn").addEventListener("click", () => openSheet($("aboutSheet")));
$("dockToggle").addEventListener("click", startListening);
$("dockSkip").addEventListener("click", skipWord);
$("localToggle").addEventListener("change", () => { if ($("localToggle").checked) refreshLocal(); });
window.addEventListener("scroll", () => document.body.classList.toggle("scrolled", window.scrollY > 70), { passive: true });
try { if (typeof screen !== "undefined" && screen.orientation && screen.orientation.lock) screen.orientation.lock("portrait").catch(() => {}); } catch (_) {}
setTimeout(() => document.body.classList.add("ready"), 7000);
document.addEventListener("gesturestart", e => e.preventDefault());
document.addEventListener("touchmove", e => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
if (typeof ResizeObserver !== "undefined" && $("bottomStack")) new ResizeObserver(() => document.documentElement.style.setProperty("--stack-h", Math.min(320, $("bottomStack").offsetHeight) + "px")).observe($("bottomStack"));
wirePersistence();
function updateNet() { const off = !navigator.onLine; document.body.classList.toggle("offline", off); if ($("netPill")) $("netPill").hidden = !off; }
window.addEventListener("online", updateNet); window.addEventListener("offline", updateNet); updateNet();
function onPresetChange() {
  const v = $("soundPreset").value;
  if (window.Premium && !Premium.allow("enhancer", v)) { $("soundPreset").value = $("soundPreset").dataset.prev || "off"; return; }
  $("soundPreset").dataset.prev = v;
  if (!audioSurah || !currentUrl) return;
  const active = !!audioEl._eq;
  if (v !== "off" && active) { applyPreset(v); return; }
  if (v === "off" && !active) return;
  pendingSeek = audioEl.currentTime || 0; const resume = !audioEl.paused; loadAudioSurah(audioSurah.number, resume);
}
$("soundPreset").addEventListener("change", onPresetChange);
$("audioBack").addEventListener("click", () => skipAudio(-15));
$("audioFwd").addEventListener("click", () => skipAudio(15));
$("saveOffline").addEventListener("click", downloadCurrent);
wireAmbience(); renderDownloads(); refreshSaveButton();
$("gateStart").addEventListener("click", () => { gateOk = true; if ($("gateRemember").checked) cache.set("gateOff", "1"); closeSheet($("gateSheet")); startListening(); });
$("gateSkip").addEventListener("click", () => { gateOk = true; if ($("gateRemember").checked) cache.set("gateOff", "1"); closeSheet($("gateSheet")); startListening(); });
if (typeof ResizeObserver !== "undefined" && $("liveBar")) new ResizeObserver(() => { const h = $("liveBar").offsetHeight; if (h) document.documentElement.style.setProperty("--live-h", Math.min(260, h + 14) + "px"); }).observe($("liveBar"));

decorateSectionHeadings();
setupPwa();
buildReciters(); buildEq(); setPlaying(false); refreshLocal(); syncDock();
routeFromHash();
init();


/* ----- recitation volume (separate from the background-sound volume) ----- */
function applyRecVolume() {
  const sl = $("audioVolume"); if (!sl || !audioEl) return;
  const v = Math.max(0, Math.min(1, Number(sl.value) / 100));
  if (audioChain && audioChain.vol && audioEl._eq) { try { audioChain.vol.gain.setTargetAtTime(v, audioChain.vol.context.currentTime, 0.04); } catch (_) {} audioEl.volume = 1; }
  else audioEl.volume = v;
}
(function () {
  const sl = $("audioVolume"); if (!sl) return;
  const saved = cache.get("opt-audioVolume"); if (saved !== null) sl.value = saved;
  const paint = () => sl.style.setProperty("--fill", sl.value + "%");
  paint();
  sl.addEventListener("input", () => { paint(); applyRecVolume(); cache.set("opt-audioVolume", sl.value); });
  /* the audio element is replaced when a new Surah loads, so re-apply whenever playback starts */
  setInterval(() => { if (audioPlaying) applyRecVolume(); }, 1500);
  document.addEventListener("reciterchange", applyRecVolume);
  applyRecVolume();
})();

/* ----- real app: "Now playing" controls in the notification shade and on the lock screen ----- */
let npLast = 0;
function syncNowPlaying(force) {
  if (!(window.Platform && Platform.isNative)) return;
  const now = Date.now(); if (!force && now - npLast < 4000) return; npLast = now;
  if (!audioSurah) { Platform.clearNowPlaying(); return; }
  Platform.nowPlaying({ title: $("audioNowTitle").textContent || "", artist: $("audioNowMeta").textContent || "", playing: !!audioPlaying,
    position: Math.round((audioEl.currentTime || 0) * 1000), duration: Math.round((isFinite(audioEl.duration) ? audioEl.duration : 0) * 1000) });
}
function initNativeAudioHooks() {
  if (!(window.Platform && Platform.isNative)) return;
  setInterval(() => { if (audioPlaying) syncNowPlaying(false); }, 5000);
  document.addEventListener("nurplaystate", () => syncNowPlaying(true));
  Platform.onMediaAction(a => {
    if (!a) return;
    if (a.action === "play" && !audioPlaying) $("audioPlay").click();
    else if (a.action === "pause" && audioPlaying) $("audioPlay").click();
    else if (a.action === "next") $("audioNext").click();
    else if (a.action === "previous") $("audioPrev").click();
    else if (a.action === "seek" && isFinite(audioEl.duration)) audioEl.currentTime = Math.max(0, (a.position || 0) / 1000);
  });
}

/* ----- real app: the phone's back button / gesture ----- */
function initNativeBack() {
  if (!(window.Platform && Platform.isNative)) return;
  const SUB = ["prayerPage", "qiblaPage", "azkarPage", "tasbihPage", "namesPage"];
  Platform.onBack(() => {
    const top = sheetStack[sheetStack.length - 1];
    if (top) { closeSheet(top); return; }
    if (SUB.includes(currentPage)) { goPage("morePage"); return; }
    if (currentPage && currentPage !== "homePage") { goPage("homePage"); return; }
    Platform.minimizeApp();
  });
}

document.addEventListener("DOMContentLoaded", () => { initNativeAudioHooks(); initNativeBack(); });


/* ----- offline: quietly save the whole Qur'an text (Arabic + English) once, so any Surah opens with no internet ----- */
async function prefetchQuranText() {
  if (cache.get("prefetch-v1") === "done" || !navigator.onLine) return;
  if (navigator.connection && navigator.connection.saveData) return;
  let ok = true;
  for (let n = 1; n <= 114; n++) {
    for (const ed of ["quran-uthmani", "en.sahih"]) {
      try { const r = await fetch(API + "/surah/" + n + "/" + ed); if (!r.ok) ok = false; await r.arrayBuffer(); } catch (_) { ok = false; }
      await new Promise(r => setTimeout(r, 120));
    }
    if (!navigator.onLine) return;
  }
  if (ok) cache.set("prefetch-v1", "done");
}
window.addEventListener("load", () => setTimeout(() => { prefetchQuranText().catch(() => {}); }, 12000));
