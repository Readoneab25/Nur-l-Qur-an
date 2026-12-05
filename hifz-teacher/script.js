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
let restartFailures = 0, networkErrors = 0, lastActivity = 0, watchdog = 0, wakeLock = null;
let lastAlertCursor = -1, sameWordAlerts = 0, hintTimer = 0;
let audioSurah = null, audioPlaying = false, audioLoadGeneration = 0, audioSeeking = false, audioIndex = 0;
const audioEl = $("surahAudio");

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
function safeText(el, value) { if (el) el.textContent = value == null ? "" : String(value); }
function matchMode() { const s = $("matchMode"); return (s && s.value) || "balanced"; }

/* ---------- navigation ---------- */
const PAGE_KEYS = { hifzPage: "hifz", readPage: "read", audioPage: "listen", namesPage: "names" };
function setPage(id, fromHash) {
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active-page", p.id === id));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.page === id));
  if (id !== "hifzPage") stopListening();
  if (id === "audioPage") probeReciters();
  if (!fromHash) { try { history.replaceState(null, "", "#" + PAGE_KEYS[id]); } catch (_) {} }
  window.scrollTo({ top: 0, behavior: "auto" });
}
function routeFromHash() {
  const key = location.hash.slice(1);
  const id = Object.keys(PAGE_KEYS).find(k => PAGE_KEYS[k] === key);
  if (id) setPage(id, true);
}
document.querySelectorAll(".nav-btn").forEach(b => b.addEventListener("click", () => setPage(b.dataset.page)));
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
  } catch (e) {
    console.error(e);
    safeText($("readerStatus"), "Could not load the Surah catalogue. Check your connection and reload.");
    safeText($("hifzStatus"), "Could not load Surahs. Please check your connection.");
    renderNames(namesOfAllah);
  }
}
async function getSurah(n, edition = "quran-uthmani") {
  const key = "surah-" + n + "-" + edition, saved = cache.get(key);
  if (saved) { try { return JSON.parse(saved); } catch (_) {} }
  const data = await getJson(API + "/surah/" + n + "/" + edition);
  cache.set(key, JSON.stringify(data));
  return data;
}

/* ---------- settings ---------- */
function restoreSettings() {
  const mode = cache.get("matchMode"), lang = cache.get("recLang");
  if (mode && $("matchMode")) $("matchMode").value = mode;
  if (lang && $("recLang")) $("recLang").value = lang;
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
function paintAll() { for (let i = 0; i < hifzWords.length; i++) paintWord(i); scrollToCurrentWord(); }
function scrollToCurrentWord() {
  if (!$("autoScroll").checked || !listening || scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    const el = wordEls[hifzCursor]; if (!el) return;
    const rect = el.getBoundingClientRect();
    const topLimit = 110;
    const bottomLimit = window.innerHeight - 170;
    let delta = 0;
    if (rect.top < topLimit) delta = rect.top - topLimit; else if (rect.bottom > bottomLimit) delta = rect.bottom - bottomLimit;
    if (Math.abs(delta) > 2) window.scrollBy({ top: delta, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
}
function updateHifzProgress() {
  showExpectedWord();
  const total = hifzWords.length, pct = total ? Math.round(hifzCursor / total * 100) : 0;
  safeText($("hifzPercent"), pct + "%");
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
  resetProgress(); paintAll(); updateHifzProgress();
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
  rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 5;
  const alive = () => listening && recognition === rec;
  rec.onstart = () => { if (!alive()) return; lastActivity = Date.now(); lastFinalIndex = -1; seg = { index: -1, startCursor: hifzCursor }; restartFailures = 0; safeText($("listenState"), "LISTENING"); };
  rec.onaudiostart = () => { if (alive()) { lastActivity = Date.now(); showHint("Microphone is on. Recite when ready."); } };
  rec.onspeechstart = () => { if (alive()) { lastActivity = Date.now(); showHint("Hearing you…"); } };
  rec.onspeechend = () => { if (alive()) lastActivity = Date.now(); };
  rec.onnomatch = () => { if (alive()) { lastActivity = Date.now(); showHint("The service heard sound but could not match words. Try speaking a little slower and closer to the mic.", 6000); } };
  rec.onresult = e => {
    if (!alive()) return;
    lastActivity = Date.now(); networkErrors = 0;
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
    if (err === "network") {
      networkErrors++;
      if (networkErrors <= 3) { showHint("Connection hiccup — reconnecting…", 3000); return; }
    }
    const messages = {
      "not-allowed": "Microphone permission denied. Allow microphone access in browser settings.",
      "service-not-allowed": "Speech recognition is unavailable in this browser.",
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
  if (!navigator.onLine) { safeText($("hifzStatus"), "Internet is required by this browser speech-recognition service. Reconnect and try again."); return; }
  audioEl.pause();
  const probe = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!probe) { safeText($("hifzStatus"), "Your browser does not support speech recognition. Use a recent Chrome-based browser."); return; }
  recognitionGeneration++; lastFinalIndex = -1; mismatchStreak = 0; restartFailures = 0; networkErrors = 0;
  seg = { index: -1, startCursor: hifzCursor };
  listening = true; $("startHifz").disabled = true; $("stopHifz").disabled = false;
  if ($("skipHifz")) $("skipHifz").disabled = false;
  document.body.classList.add("is-listening");
  safeText($("listenState"), "STARTING");
  safeText($("hifzStatus"), navigator.vibrate ? "Listening continuously. Recite naturally; a short vibration marks a possible mismatch." : "Listening continuously. This browser does not expose phone vibration; mismatch feedback will be shown on screen.");
  lastActivity = Date.now();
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
  listening = false; recognitionGeneration++;
  clearInterval(watchdog); watchdog = 0;
  const old = recognition; recognition = null;
  if (old) { old.onend = null; old.onresult = null; old.onerror = null; try { old.abort(); } catch (_) {} }
  releaseScreen();
  document.body.classList.remove("is-listening");
  if ($("startHifz")) $("startHifz").disabled = false;
  if ($("stopHifz")) $("stopHifz").disabled = true;
  if ($("skipHifz")) $("skipHifz").disabled = true;
  showHint("");
  if ($("listenState")) safeText($("listenState"), "PAUSED");
}

/* ---------- reader ---------- */
function openMushafReader(data, translation) {
  const root = $("readerMushaf"); root.replaceChildren();
  data.ayahs.forEach((a, i) => {
    const wrap = document.createElement("div"); wrap.className = "reader-ayah";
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
    openMushafReader(ar, en);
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
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.4"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4"/></svg>';
let recitersProbed = false;
function setPlaying(flag) {
  audioPlaying = flag;
  $("audioPlay").innerHTML = flag ? ICON_PAUSE : ICON_PLAY;
  $("audioPlay").setAttribute("aria-label", flag ? "Pause" : "Play");
  document.body.classList.toggle("is-playing", flag);
  if ("mediaSession" in navigator) { try { navigator.mediaSession.playbackState = flag ? "playing" : "paused"; } catch (_) {} }
}
function buildReciters() {
  const sel = $("audioReciter");
  sel.replaceChildren(...RECITERS.map(([id, name]) => { const o = document.createElement("option"); o.value = id; o.textContent = name; return o; }));
  const saved = cache.get("reciter");
  if (saved && RECITERS.some(r => r[0] === saved)) sel.value = saved;
}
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
/* Quietly disable reciters whose full-Surah file does not exist on the CDN. */
async function probeReciters() {
  if (recitersProbed) return; recitersProbed = true;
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
function updateMediaSession() {
  if (!("mediaSession" in navigator) || !audioSurah || typeof MediaMetadata === "undefined") return;
  try {
    const sel = $("audioReciter");
    navigator.mediaSession.metadata = new MediaMetadata({ title: audioSurah.englishName + " • " + audioSurah.name, artist: sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : "", album: "Nur-l-Qur'an" });
    navigator.mediaSession.setActionHandler("play", () => audioEl.play());
    navigator.mediaSession.setActionHandler("pause", () => audioEl.pause());
    navigator.mediaSession.setActionHandler("previoustrack", () => playAudioIndex((audioSurah ? audioSurah.number : 1) - 2));
    navigator.mediaSession.setActionHandler("nexttrack", () => playAudioIndex(audioSurah ? audioSurah.number : 0));
  } catch (_) {}
}
function formatTime(s) { if (!Number.isFinite(s)) return "0:00"; return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"); }
function audioUrl(n, edition) { return "https://cdn.islamic.network/quran/audio-surah/128/" + encodeURIComponent(edition) + "/" + Number(n) + ".mp3"; }
async function loadAudioSurah(n, autoplay = false) {
  stopSurahAudio();
  const generation = ++audioLoadGeneration;
  audioSurah = surahs.find(s => s.number === Number(n)); if (!audioSurah) return;
  audioIndex = Number(n) - 1;
  safeText($("audioStatus"), "Loading recitation…");
  safeText($("audioNowTitle"), audioSurah.englishName + " • " + audioSurah.name);
  safeText($("audioNowMeta"), $("audioReciter").selectedOptions[0] ? $("audioReciter").selectedOptions[0].textContent : "Complete Surah");
  safeText($("playlistTitle"), "Nearby Surahs");
  safeText($("audioCurrentTime"), "0:00"); safeText($("audioDuration"), "0:00");
  $("audioSeek").value = "0"; $("audioProgress").style.width = "0%";
  renderPlaylist(); updateMediaSession();
  let started = false;
  audioEl.oncanplay = () => {
    if (generation !== audioLoadGeneration || started) return;
    safeText($("audioStatus"), "Ready. Complete Surah, continuous recitation.");
    if (autoplay) { started = true; playLoadedAudio(); }
  };
  audioEl.src = audioUrl(n, $("audioReciter").value);
  audioEl.load();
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
  audioEl.play().then(() => setPlaying(true)).catch(() => safeText($("audioStatus"), "Tap play again when the recording is ready."));
}
function playAudioIndex(i) { const n = Math.max(1, Math.min(114, i + 1)); $("audioSurah").value = String(n); loadAudioSurah(n, true); }
function stopSurahAudio() {
  audioLoadGeneration++; audioEl.oncanplay = null; audioEl.pause(); audioEl.removeAttribute("src"); audioEl.load();
  setPlaying(false);
}
function toggleAudio() {
  if (!audioSurah) { loadAudioSurah($("audioSurah").value, true); return; }
  if (audioEl.paused) playLoadedAudio(); else { audioEl.pause(); setPlaying(false); }
}
audioEl.addEventListener("timeupdate", () => {
  if (!Number.isFinite(audioEl.duration) || audioEl.duration <= 0) return;
  const p = audioEl.currentTime / audioEl.duration;
  $("audioProgress").style.width = (p * 100) + "%";
  safeText($("audioCurrentTime"), formatTime(audioEl.currentTime)); safeText($("audioDuration"), formatTime(audioEl.duration));
  if (!audioSeeking) $("audioSeek").value = String(Math.round(p * 1000));
});
$("audioSeek").addEventListener("pointerdown", () => audioSeeking = true);
$("audioSeek").addEventListener("pointerup", () => audioSeeking = false);
$("audioSeek").addEventListener("change", () => audioSeeking = false);
$("audioSeek").addEventListener("input", () => {
  audioSeeking = true;
  if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) audioEl.currentTime = Number($("audioSeek").value) / 1000 * audioEl.duration;
});
audioEl.addEventListener("play", () => setPlaying(true));
audioEl.addEventListener("pause", () => setPlaying(false));
audioEl.addEventListener("ended", () => {
  setPlaying(false);
  if ($("audioRepeat").checked) { audioEl.currentTime = 0; playLoadedAudio(); return; }
  if ($("audioAutoNext").checked && audioSurah && audioSurah.number < 114) { playAudioIndex(audioSurah.number); return; }
  safeText($("audioStatus"), "Surah finished."); renderPlaylist();
});
audioEl.addEventListener("error", () => {
  if (!audioEl.getAttribute("src")) return;
  const sel = $("audioReciter"), failed = sel.value;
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

/* ---------- wiring ---------- */
$("hifzSurah").addEventListener("change", e => { cache.set("sel-hifzSurah", e.target.value); openHifzSurah(e.target.value); });
$("readSurah").addEventListener("change", e => { cache.set("sel-readSurah", e.target.value); openReaderSurah(e.target.value); });
$("audioSurah").addEventListener("change", e => { cache.set("sel-audioSurah", e.target.value); loadAudioSurah(e.target.value); });
$("audioReciter").addEventListener("change", () => { cache.set("reciter", $("audioReciter").value); if (audioSurah) { const resume = !audioEl.paused; loadAudioSurah(audioSurah.number, resume); } });
$("memorizeMode").addEventListener("click", () => { $("memorizeMode").classList.add("selected"); $("followMode").classList.remove("selected"); $("hideText").checked = true; paintAll(); });
$("followMode").addEventListener("click", () => { $("followMode").classList.add("selected"); $("memorizeMode").classList.remove("selected"); $("hideText").checked = false; paintAll(); });
$("hideText").addEventListener("change", paintAll);
$("showHifzText").addEventListener("click", () => { $("hideText").checked = !$("hideText").checked; $("showHifzText").textContent = $("hideText").checked ? "Reveal text" : "Hide text again"; paintAll(); });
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
  cache.set("recLang", $("recLang").value);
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
$("audioPrev").addEventListener("click", () => playAudioIndex((audioSurah ? audioSurah.number : 1) - 2));
$("audioNext").addEventListener("click", () => playAudioIndex(audioSurah ? audioSurah.number : 0));
window.addEventListener("pagehide", () => { stopListening(); stopSurahAudio(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden && listening) { stopListening(); safeText($("hifzStatus"), "Listening paused because you left this page."); }
});

/* ---------- install as app (PWA) ---------- */
let deferredInstallPrompt = null;
function setupPwa() {
  if ("serviceWorker" in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController && !reloaded && !listening) { reloaded = true; location.reload(); } });
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(err => console.warn("Offline shell registration failed", err)));
  }
  const button = $("appInstallBtn"); if (!button) return;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) { button.hidden = true; return; }
  window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); deferredInstallPrompt = event; button.hidden = false; });
  button.addEventListener("click", async () => {
    if (!deferredInstallPrompt) { safeText($("hifzStatus"), "To install, open Chrome's menu and choose Add to Home screen or Install app."); return; }
    deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; button.hidden = true;
  });
  window.addEventListener("appinstalled", () => { button.hidden = true; deferredInstallPrompt = null; });
}
setupPwa();
buildReciters(); buildEq(); setPlaying(false);
routeFromHash();
init();
