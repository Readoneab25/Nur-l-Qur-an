// Uses the exact Qur'an text API source used by Nur-l-Qur'an (text.html).
const API = "https://api.alquran.cloud/v1";
const $ = id => document.getElementById(id);
let allSurahs = [], currentSurah = null, ayahs = [], mode = "memorize";
let ayahIndex = 0, wordIndex = 0, mistakes = 0, recognition = null, listening = false, silenceTimer = null;
const cache = new Map();

async function loadSurahs() {
  try {
    const r = await fetch(API + "/surah");
    if (!r.ok) throw new Error("Surah list request failed");
    const j = await r.json();
    if (j.code !== 200 || !Array.isArray(j.data)) throw new Error("Invalid response");
    allSurahs = j.data;
    $("loadStatus").textContent = "Choose any of the 114 Surahs to begin.";
    renderSurahs(allSurahs);
  } catch (e) {
    console.error(e);
    $("loadStatus").textContent = "Could not load Surahs. Check your internet connection and reload.";
  }
}

function renderSurahs(list) {
  const root = $("surahList");
  root.replaceChildren();
  list.forEach(s => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "surah-card";
    const num = document.createElement("span");
    num.className = "surah-number";
    num.textContent = s.number;
    const info = document.createElement("span");
    info.className = "surah-info";
    const name = document.createElement("strong");
    name.textContent = s.englishName;
    const detail = document.createElement("small");
    detail.textContent = s.name + " • " + s.numberOfAyahs + " ayahs • " + s.revelationType;
    info.append(name, detail);
    const arrow = document.createElement("span");
    arrow.className = "surah-arrow";
    arrow.textContent = "›";
    card.append(num, info, arrow);
    card.addEventListener("click", () => openSurah(s));
    root.append(card);
  });
}

async function openSurah(s) {
  $("loadStatus").textContent = "Loading " + s.englishName + "...";
  try {
    let data = cache.get(s.number);
    if (!data) {
      const r = await fetch(API + "/surah/" + s.number + "/quran-uthmani");
      if (!r.ok) throw new Error("Surah text request failed");
      const j = await r.json();
      if (j.code !== 200 || !j.data || !Array.isArray(j.data.ayahs)) throw new Error("Invalid ayah data");
      data = j.data;
      cache.set(s.number, data);
    }
    currentSurah = data;
    ayahs = data.ayahs.map(a => ({ number:a.numberInSurah, text:a.text, words:a.text.trim().split(/\s+/).filter(Boolean) }));
    ayahIndex = 0;
    $("homePage").classList.add("hidden");
    $("lessonPage").classList.remove("hidden");
    $("modeLabel").textContent = mode === "memorize" ? "MEMORIZE MODE" : "PRACTICE MODE";
    $("lessonInstruction").textContent = mode === "memorize"
      ? "Recite each word from memory. Correct words appear as you go."
      : "Read the visible ayah aloud, one word at a time.";
    renderAyah();
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    $("loadStatus").textContent = "Could not load this Surah. Check your connection and try again.";
  }
}

function setMode(next) {
  mode = next;
  $("memorizeHomeBtn").classList.toggle("selected-mode", mode === "memorize");
  $("practiceHomeBtn").classList.toggle("selected-mode", mode === "practice");
  $("memorizeHomeBtn").setAttribute("aria-pressed", String(mode === "memorize"));
  $("practiceHomeBtn").setAttribute("aria-pressed", String(mode === "practice"));
}

function makeWord(text, index) {
  const span = document.createElement("span");
  span.className = "word";
  span.textContent = text;
  span.dataset.index = index;
  return span;
}

function showAcceptedWords() {
  $("words").replaceChildren();
  const list = ayahs[ayahIndex].words;
  for (let i = 0; i < wordIndex; i++) {
    const el = makeWord(list[i], i);
    el.classList.add("correct");
    $("words").append(el);
  }
  $("emptyMessage").classList.toggle("hidden", wordIndex > 0);
}

function renderAyah() {
  stopListening();
  wordIndex = 0;
  mistakes = 0;
  const a = ayahs[ayahIndex];
  $("ayahTitle").textContent = "Surah " + currentSurah.englishName + " — Ayah " + a.number + " of " + currentSurah.numberOfAyahs;
  $("completePanel").classList.add("hidden");
  $("feedback").textContent = "";
  $("hintText").textContent = "";
  $("statusText").textContent = "Tap Start Listening when you are ready.";
  $("words").replaceChildren();
  $("emptyMessage").classList.toggle("hidden", mode === "practice");
  if (mode === "practice") a.words.forEach((w,i) => $("words").append(makeWord(w,i)));
  else showAcceptedWords();
}

function normalizeArabic(s) {
  return s.toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[.,،؛:!?؟۞]/g, "").trim();
}

function ding() {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = new C(), o = c.createOscillator(), g = c.createGain();
    o.frequency.value = 880; g.gain.value = 0.06;
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.12);
    o.onended = () => c.close();
  } catch (_) {}
}

function resetSilenceTimer() {
  clearTimeout(silenceTimer);
  silenceTimer = setTimeout(() => {
    if (!listening || wordIndex >= ayahs[ayahIndex].words.length) return;
    $("hintText").textContent = "Hint: " + ayahs[ayahIndex].words[wordIndex].charAt(0) + " ...";
    $("statusText").textContent = "Take your time. Try the word again.";
  }, 5000);
}

function acceptWord() {
  const i = wordIndex++;
  ding();
  $("feedback").textContent = "";
  $("hintText").textContent = "";
  if (mode === "memorize") showAcceptedWords();
  else {
    const el = $("words").querySelector('[data-index="' + i + '"]');
    if (el) { el.classList.remove("wrong"); el.classList.add("correct"); }
  }
  if (wordIndex >= ayahs[ayahIndex].words.length) finishAyah();
  else { $("statusText").textContent = "Correct! Continue with the next word."; resetSilenceTimer(); }
}

function handleTranscript(transcript) {
  if (!listening || wordIndex >= ayahs[ayahIndex].words.length) return;
  const heard = normalizeArabic(transcript).split(/\s+/).filter(Boolean);
  if (!heard.length) return;
  clearTimeout(silenceTimer);
  for (const token of heard) {
    if (wordIndex >= ayahs[ayahIndex].words.length) break;
    const expected = normalizeArabic(ayahs[ayahIndex].words[wordIndex]);
    if (token === expected) acceptWord();
    else {
      mistakes++;
      if (mode === "memorize") {
        showAcceptedWords();
        const wrong = makeWord(ayahs[ayahIndex].words[wordIndex], wordIndex);
        wrong.classList.add("wrong");
        $("words").append(wrong);
      } else {
        const el = $("words").querySelector('[data-index="' + wordIndex + '"]');
        if (el) el.classList.add("wrong");
      }
      $("feedback").textContent = "Heard: " + transcript + " • Try the highlighted word again.";
      $("statusText").textContent = "Not quite. Try the same word again.";
      resetSilenceTimer();
      break;
    }
  }
}

function finishAyah() {
  stopListening();
  $("completePanel").classList.remove("hidden");
  $("completeTitle").textContent = "Masha Allah! Ayah " + ayahs[ayahIndex].number + " complete!";
  $("scoreText").textContent = ayahs[ayahIndex].words.length + " words completed • " + mistakes + " mistake" + (mistakes === 1 ? "" : "s");
  $("nextBtn").textContent = ayahIndex + 1 < ayahs.length ? "Next Ayah →" : "Finish Surah";
  $("statusText").textContent = "You completed this ayah.";
}

function makeRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  const rec = new SR();
  rec.lang = "ar-SA";
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = event => {
    let finalText = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (!result[0] || !result[0].transcript) continue;
      if (result.isFinal) finalText += result[0].transcript + " ";
      else {
        $("statusText").textContent = "Listening: " + result[0].transcript;
        resetSilenceTimer();
      }
    }
    if (finalText.trim()) handleTranscript(finalText.trim());
  };
  rec.onerror = event => {
    $("statusText").textContent = event.error === "not-allowed"
      ? "Microphone permission was not allowed. Check browser settings."
      : "Listening problem: " + event.error + ". Tap Start Listening to try again.";
    stopListening();
  };
  rec.onend = () => {
    if (listening && recognition === rec) { try { rec.start(); } catch (_) {} }
  };
  return rec;
}

function startListening() {
  if (listening) { stopListening(); return; }
  recognition = makeRecognition();
  if (!recognition) { $("statusText").textContent = "Voice listening is not supported. Please try Chrome."; return; }
  listening = true;
  $("listenBtn").textContent = "Listening... Tap To Stop";
  $("listenBtn").classList.add("listening");
  $("statusText").textContent = "Listening in Arabic. Recite the next word.";
  resetSilenceTimer();
  try { recognition.start(); }
  catch (_) {
    listening = false;
    $("listenBtn").textContent = "🎙 Start Listening";
    $("listenBtn").classList.remove("listening");
    $("statusText").textContent = "Could not start the microphone. Please try again.";
  }
}

function stopListening() {
  listening = false;
  clearTimeout(silenceTimer);
  if (recognition) {
    const old = recognition;
    recognition = null;
    try { old.onend = null; old.stop(); } catch (_) {}
  }
  $("listenBtn").textContent = "🎙 Start Listening";
  $("listenBtn").classList.remove("listening");
}

function showHome() {
  stopListening();
  $("lessonPage").classList.add("hidden");
  $("homePage").classList.remove("hidden");
  $("completePanel").classList.add("hidden");
  window.scrollTo(0,0);
}

$("memorizeHomeBtn").addEventListener("click", () => setMode("memorize"));
$("practiceHomeBtn").addEventListener("click", () => setMode("practice"));
$("homeBackBtn").addEventListener("click", showHome);
$("listenBtn").addEventListener("click", startListening);
$("resetBtn").addEventListener("click", renderAyah);
$("hintBtn").addEventListener("click", () => {
  const list = ayahs[ayahIndex] && ayahs[ayahIndex].words;
  if (list && wordIndex < list.length) $("hintText").textContent = "Hint: " + list[wordIndex].charAt(0) + " ...";
});
$("nextBtn").addEventListener("click", () => {
  if (ayahIndex + 1 < ayahs.length) { ayahIndex++; renderAyah(); }
  else showHome();
});
$("surahSearch").addEventListener("input", event => {
  const q = event.target.value.trim().toLowerCase();
  renderSurahs(allSurahs.filter(s =>
    String(s.number).includes(q) || s.englishName.toLowerCase().includes(q) ||
    s.name.toLowerCase().includes(q) || s.englishNameTranslation.toLowerCase().includes(q)
  ));
});

setMode("memorize");
loadSurahs();
