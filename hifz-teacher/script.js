const ayahs = [
  ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ", "الرَّحِيمِ"],
  ["الْحَمْدُ", "لِلَّهِ", "رَبِّ", "الْعَالَمِينَ"],
  ["الرَّحْمَٰنِ", "الرَّحِيمِ"],
  ["مَالِكِ", "يَوْمِ", "الدِّينِ"],
  ["إِيَّاكَ", "نَعْبُدُ", "وَإِيَّاكَ", "نَسْتَعِينُ"],
  ["اهْدِنَا", "الصِّرَاطَ", "الْمُسْتَقِيمَ"],
  ["صِرَاطَ", "الَّذِينَ", "أَنْعَمْتَ", "عَلَيْهِمْ", "غَيْرِ", "الْمَغْضُوبِ", "عَلَيْهِمْ", "وَلَا", "الضَّالِّينَ"]
];

const $ = (id) => document.getElementById(id);
const homePage = $("homePage"), lessonPage = $("lessonPage");
const wordsEl = $("words"), emptyMessage = $("emptyMessage");
let mode = "memorize", ayahIndex = 0, wordIndex = 0, mistakes = 0;
let recognition = null, listening = false, silenceTimer = null;

function showHome() {
  stopListening();
  lessonPage.classList.add("hidden");
  homePage.classList.remove("hidden");
}
function startLesson(nextMode) {
  mode = nextMode;
  ayahIndex = 0;
  homePage.classList.add("hidden");
  lessonPage.classList.remove("hidden");
  $("modeLabel").textContent = mode === "memorize" ? "MEMORIZE MODE" : "PRACTICE MODE";
  $("lessonInstruction").textContent = mode === "memorize" ? "Say each word from memory." : "Read the words as you say them.";
  renderAyah();
}
function renderAyah() {
  stopListening();
  wordIndex = 0;
  mistakes = 0;
  $("ayahTitle").textContent = `Surah Al-Fatiha - Ayah ${ayahIndex + 1} of 7`;
  $("completePanel").classList.add("hidden");
  $("feedback").textContent = "";
  $("hintText").textContent = "";
  $("statusText").textContent = "Tap Start Listening when you are ready.";
  wordsEl.innerHTML = "";
  const ayah = ayahs[ayahIndex];
  emptyMessage.classList.toggle("hidden", mode === "practice");
  if (mode === "practice") {
    ayah.forEach((word, i) => wordsEl.appendChild(makeWord(word, i)));
  } else {
    showAcceptedWords();
  }
}
function makeWord(word, index) {
  const span = document.createElement("span");
  span.className = "word";
  span.textContent = word;
  span.dataset.index = index;
  return span;
}
function showAcceptedWords() {
  wordsEl.innerHTML = "";
  for (let i = 0; i < wordIndex; i++) {
    const span = makeWord(ayahs[ayahIndex][i], i);
    span.classList.add("correct");
    wordsEl.appendChild(span);
  }
  emptyMessage.classList.toggle("hidden", wordIndex > 0);
}
function normalizeArabic(value) {
  return value.toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[.,،؛:!?؟]/g, "")
    .trim();
}
function findTarget(transcript) {
  const heard = normalizeArabic(transcript).split(/\s+/).filter(Boolean);
  const expected = normalizeArabic(ayahs[ayahIndex][wordIndex]);
  return heard.some(token => token === expected);
}
function playDing() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext(), osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.07;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
    osc.onended = () => ctx.close();
  } catch (_) {}
}
function resetSilenceTimer() {
  clearTimeout(silenceTimer);
  silenceTimer = setTimeout(() => {
    if (!listening || mode !== "memorize" || wordIndex >= ayahs[ayahIndex].length) return;
    const firstLetter = ayahs[ayahIndex][wordIndex].trim().charAt(0);
    $("hintText").textContent = `Hint: ${firstLetter} ...`;
    $("statusText").textContent = "Take your time. Try the word again.";
  }, 5000);
}
function handleTranscript(transcript) {
  if (!listening || wordIndex >= ayahs[ayahIndex].length) return;
  clearTimeout(silenceTimer);
  const expected = ayahs[ayahIndex][wordIndex];
  const isCorrect = findTarget(transcript);
  if (mode === "memorize") {
    if (isCorrect) {
      $("feedback").textContent = "";
      $("hintText").textContent = "";
      wordIndex++;
      playDing();
      showAcceptedWords();
      if (wordIndex === ayahs[ayahIndex].length) finishAyah();
      else {
        $("statusText").textContent = "Correct! Now say the next word.";
        resetSilenceTimer();
      }
    } else {
      mistakes++;
      showAcceptedWords();
      const bad = makeWord(expected, wordIndex);
      bad.classList.add("wrong");
      wordsEl.appendChild(bad);
      $("feedback").textContent = `You said: ${transcript} — Correct is: ${expected}`;
      $("statusText").textContent = "Try that same word again.";
      resetSilenceTimer();
    }
  } else {
    const current = wordsEl.querySelector(`[data-index="${wordIndex}"]`);
    if (isCorrect) {
      current.classList.remove("wrong");
      current.classList.add("correct");
      wordIndex++;
      playDing();
      $("feedback").textContent = "";
      if (wordIndex === ayahs[ayahIndex].length) finishAyah();
      else $("statusText").textContent = "Good! Continue with the next word.";
    } else {
      mistakes++;
      if (current) {
        current.classList.remove("correct");
        current.classList.add("wrong");
      }
      $("feedback").textContent = `You said: ${transcript} — Correct is: ${expected}`;
      $("statusText").textContent = "Try the highlighted word again.";
    }
  }
}
function finishAyah() {
  stopListening();
  $("completePanel").classList.remove("hidden");
  $("completeTitle").textContent = `Masha Allah! Ayah ${ayahIndex + 1} Complete!`;
  $("scoreText").textContent = `${ayahs[ayahIndex].length} / ${ayahs[ayahIndex].length} Words Correct, ${mistakes} Mistake${mistakes === 1 ? "" : "s"}`;
  $("nextBtn").textContent = ayahIndex === 6 ? "Finish Al-Fatiha" : "Next Ayah →";
  $("statusText").textContent = "You completed this Ayah.";
}
function makeRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  const rec = new SpeechRecognition();
  rec.lang = "ar-SA";
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (event) => {
    let finalText = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result[0] && result[0].transcript) {
        if (result.isFinal) finalText += result[0].transcript + " ";
        else if (result[0].transcript.trim()) {
          $("statusText").textContent = `Listening: ${result[0].transcript}`;
          resetSilenceTimer();
        }
      }
    }
    if (finalText.trim()) handleTranscript(finalText.trim());
  };
  rec.onerror = (event) => {
    $("statusText").textContent = event.error === "not-allowed"
      ? "Microphone permission was not allowed. Check your browser settings."
      : `Listening problem: ${event.error}. Tap Start Listening to try again.`;
    stopListening();
  };
  rec.onend = () => {
    if (listening) {
      try { rec.start(); } catch (_) {}
    }
  };
  return rec;
}
function startListening() {
  if (listening) {
    stopListening();
    return;
  }
  recognition = makeRecognition();
  if (!recognition) {
    $("statusText").textContent = "Voice listening is not supported in this browser. Try Chrome.";
    return;
  }
  listening = true;
  $("listenBtn").textContent = "Listening... Tap To Stop";
  $("listenBtn").classList.add("listening");
  $("statusText").textContent = "Listening in Arabic. Say the next word clearly.";
  resetSilenceTimer();
  try {
    recognition.start();
  } catch (_) {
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
function resetCurrent() {
  stopListening();
  renderAyah();
}
$("memorizeHomeBtn").addEventListener("click", () => startLesson("memorize"));
$("practiceHomeBtn").addEventListener("click", () => startLesson("practice"));
$("surahCard").addEventListener("click", () => startLesson("memorize"));
$("homeBackBtn").addEventListener("click", showHome);
$("listenBtn").addEventListener("click", startListening);
$("hintBtn").addEventListener("click", () => {
  if (wordIndex >= ayahs[ayahIndex].length) return;
  $("hintText").textContent = `Hint: ${ayahs[ayahIndex][wordIndex].trim().charAt(0)} ...`;
});
$("resetBtn").addEventListener("click", resetCurrent);
let surahFinished = false;
$("nextBtn").addEventListener("click", () => {
  if (surahFinished) {
    surahFinished = false;
    showHome();
    return;
  }
  if (ayahIndex === 6) {
    stopListening();
    surahFinished = true;
    $("completeTitle").textContent = "You Finished Al-Fatiha! Alhamdulillah!";
    $("scoreText").textContent = "You completed all 7 Ayahs.";
    $("nextBtn").textContent = "Back to Home";
  } else {
    ayahIndex++;
    renderAyah();
  }
});