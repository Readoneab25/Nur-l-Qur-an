// Hifz Teacher: Quran text and reference audio use the same AlQuran.cloud source as Nur-l-Qur'an.
// Browser speech recognition tracks words; it does not certify Tajweed.
const API = "https://api.alquran.cloud/v1";
const $ = id => document.getElementById(id);
let allSurahs = [], currentSurah = null, ayahs = [], mode = "memorize";
let ayahIndex = 0, wordIndex = 0, ayahUnconfirmed = 0, sessionUnconfirmed = 0, sessionCorrect = 0;
let recognition = null, listening = false, silenceTimer = null, restartTimer = null, recognitionRestarts = 0;
let repeatAudio = false, processedResults = new Set(), surahCache = new Map(), recitersLoaded = false;
let currentWordUnconfirmed = false;
const CACHE_PREFIX = "hifz-teacher-surah-v1-";
function safeGet(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
function safeSet(key, value) { try { localStorage.setItem(key, value); } catch (_) {} }
async function fetchJson(url, timeoutMs=15000) {
  const cacheName = "hifz-quran-api-v1";
  let cache = null;
  try { if ("caches" in window) cache = await caches.open(cacheName); } catch (_) {}
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {signal:controller.signal, cache:"no-cache"});
    if (!response.ok) throw new Error("HTTP " + response.status);
    if (cache && response.type !== "opaque") {
      try { await cache.put(url, response.clone()); } catch (e) { console.warn("Quran cache storage unavailable.",e); }
    }
    return await response.json();
  } catch (networkError) {
    if (cache) {
      try {
        const saved = await cache.match(url);
        if (saved) return await saved.json();
      } catch (_) {}
    }
    throw networkError;
  } finally { clearTimeout(timer); }
}
const audio = $("referenceAudio");

async function loadSurahs() {
  const cachedList = safeGet(CACHE_PREFIX + "catalogue");
  if (cachedList) {
    try { allSurahs = JSON.parse(cachedList); renderSurahs(allSurahs); $("loadStatus").textContent = "Showing your saved Surah list. Checking for updates..."; } catch (_) {}
  }
  try {
    const j = await fetchJson(API + "/surah");
    if (j.code !== 200 || !Array.isArray(j.data)) throw new Error("Invalid Surah list");
    allSurahs = j.data; safeSet(CACHE_PREFIX + "catalogue", JSON.stringify(allSurahs));
    $("loadStatus").textContent = "All 114 Surahs are ready. Choose one to begin.";
    renderSurahs(allSurahs);
  } catch (e) {
    console.warn("Using saved Surah catalogue if available.", e);
    $("loadStatus").textContent = allSurahs.length ? "Offline mode: showing your saved Surah list. Open a Surah you have visited before." : "Could not load Surahs. Connect to the internet and reload.";
  }
}
function renderSurahs(list) {
  const root = $("surahList");
  root.replaceChildren();
  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "empty-results";
    empty.textContent = "No Surah matched that search.";
    root.append(empty);
    return;
  }
  list.forEach(s => {
    const card = document.createElement("button");
    card.type = "button"; card.className = "surah-card";
    const number = document.createElement("span"); number.className = "surah-number"; number.textContent = s.number;
    const info = document.createElement("span"); info.className = "surah-info";
    const name = document.createElement("strong"); name.textContent = s.englishName;
    const detail = document.createElement("small"); detail.textContent = s.name + " • " + s.numberOfAyahs + " ayahs • " + s.revelationType;
    info.append(name, detail);
    const arrow = document.createElement("span"); arrow.className = "surah-arrow"; arrow.textContent = "›";
    card.append(number, info, arrow);
    card.addEventListener("click", () => openSurah(s));
    root.append(card);
  });
}
async function openSurah(s) {
  $("loadStatus").textContent = "Loading " + s.englishName + "...";
  try {
    let data = surahCache.get(s.number);
    if (!data) {
      const cached = safeGet(CACHE_PREFIX + s.number);
      if (cached) { try { data = JSON.parse(cached); } catch (_) {} }
    }
    if (!data || !Array.isArray(data.ayahs) || !data.ayahs.length) {
      const j = await fetchJson(API + "/surah/" + s.number + "/quran-uthmani");
      if (j.code !== 200 || !j.data || !Array.isArray(j.data.ayahs)) throw new Error("Invalid ayah data");
      data = j.data; safeSet(CACHE_PREFIX + s.number, JSON.stringify(data));
    }
    surahCache.set(s.number, data); currentSurah = data;
    ayahs = data.ayahs.map(a => ({number:a.numberInSurah,globalNumber:a.number,text:a.text,words:a.text.trim().split(/\s+/).filter(Boolean)}));
    ayahIndex=0; ayahUnconfirmed=0; sessionUnconfirmed=0; sessionCorrect=0;
    $("homePage").classList.add("hidden"); $("lessonPage").classList.remove("hidden");
    $("modeLabel").textContent=mode==="memorize"?"MEMORIZE MODE":"PRACTICE MODE";
    $("lessonInstruction").textContent=mode==="memorize"?"Recite from memory. Only exact recognised words are confirmed.":"Follow the words while you recite and practise.";
    renderAyah(); loadReciters(); window.scrollTo(0,0);
  } catch(e) {
    console.error(e); $("loadStatus").textContent="Could not load "+s.englishName+". Connect to the internet and try again.";
  }
}
async function loadReciters() {
  if (recitersLoaded) return;
  try {
    const j = await fetchJson(API + "/edition/format/audio?language=ar");
    const list = (j.data || []).filter(x => x.language === "ar" && x.identifier);
    const preferred = ["ar.alafasy","ar.husary","ar.abdurrahmaansudais","ar.minshawi"];
    const options = [...preferred.map(id => list.find(x => x.identifier === id)).filter(Boolean), ...list.filter(x => !preferred.includes(x.identifier)).slice(0,12)];
    if (!options.length) throw new Error("No Arabic reciters returned");
    const select = $("reciterSelect"); select.replaceChildren();
    options.forEach(x => {
      const opt = document.createElement("option"); opt.value = x.identifier; opt.textContent = x.englishName || x.name || x.identifier; select.append(opt);
    });
    if (options.some(x => x.identifier === "ar.alafasy")) select.value = "ar.alafasy";
    recitersLoaded = true;
  } catch (e) { console.warn("Using default reciter.", e); }
}
function setMode(next) {
  mode = next;
  $("memorizeHomeBtn").classList.toggle("selected-mode", mode === "memorize");
  $("practiceHomeBtn").classList.toggle("selected-mode", mode === "practice");
  $("memorizeHomeBtn").setAttribute("aria-pressed", String(mode === "memorize"));
  $("practiceHomeBtn").setAttribute("aria-pressed", String(mode === "practice"));
}
function makeWord(text, index) {
  const el = document.createElement("span"); el.className = "word"; el.textContent = text; el.dataset.index = index; return el;
}
function renderWords() {
  const root = $("words"); root.replaceChildren();
  const list = ayahs[ayahIndex].words;
  if (mode === "memorize") {
    for (let i=0; i<wordIndex; i++) { const el=makeWord(list[i],i); el.classList.add("correct"); root.append(el); }
    $("emptyMessage").classList.toggle("hidden", wordIndex > 0);
    if (wordIndex < list.length) { const current=makeWord(list[wordIndex],wordIndex); current.classList.add("current-word"); if(currentWordUnconfirmed) current.classList.add("unconfirmed"); root.append(current); }
  } else {
    $("emptyMessage").classList.add("hidden");
    list.forEach((w,i) => { const el=makeWord(w,i); if(i<wordIndex) el.classList.add("correct"); else if(i===wordIndex) { el.classList.add("current-word"); if(currentWordUnconfirmed) el.classList.add("unconfirmed"); } root.append(el); });
  }
}
function updateProgress() {
  const total=ayahs[ayahIndex].words.length, pct=total?Math.round(wordIndex/total*100):0;
  $("progressText").textContent=pct+"%"; $("progressFill").style.width=pct+"%";
  $("progressBar").setAttribute("aria-valuenow",String(pct));
  $("wordCountText").textContent=wordIndex+" of "+total+" words";
  $("mistakeCountText").textContent=ayahUnconfirmed+" unclear attempt"+(ayahUnconfirmed===1?"":"s");
  $("wordState").textContent=wordIndex>=total?"Ayah complete":wordIndex?"Keep going":"Waiting to begin";
}
function renderAyah() {
  stopListening(); stopAudio(); wordIndex=0; ayahUnconfirmed=0; currentWordUnconfirmed=false; processedResults=new Set();
  const a=ayahs[ayahIndex];
  $("ayahTitle").textContent="Surah "+currentSurah.englishName+" — Ayah "+a.number+" of "+currentSurah.numberOfAyahs;
  $("completePanel").classList.add("hidden"); $("feedback").textContent=""; $("hintText").textContent="";
  $("liveTranscript").textContent="Your recognised words will appear here."; $("recognitionQuality").textContent="Recognition confidence: waiting for a result.";
  $("statusText").textContent="Tap Start Listening when you are ready."; $("recognitionQuality").textContent="Recognition confidence: waiting for a result.";
  $("audioStatus").textContent="Listen to the recitation first, then try it yourself.";
  renderWords(); updateProgress();
}
function normalizeArabic(s) {
  return String(s).normalize("NFKC").toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,"")
    .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي")
    .replace(/[.,،؛:!?؟۞۩]/g," ").replace(/\s+/g," ").trim();
}
function ding() {
  try {
    const C=window.AudioContext||window.webkitAudioContext; if(!C)return;
    const c=new C(),o=c.createOscillator(),g=c.createGain(); o.frequency.value=880;g.gain.value=.045;
    o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.09);o.onended=()=>c.close();
  } catch (_) {}
}
function showHint(auto) {
  if(!ayahs.length||wordIndex>=ayahs[ayahIndex].words.length)return;
  const chars=Array.from(ayahs[ayahIndex].words[wordIndex]);
  $("hintText").textContent=(auto?"Gentle hint: ":"Hint: ")+(chars.length>1?chars[0]+" • "+chars[chars.length-1]:chars[0]);
}
function resetHintTimer() {
  clearTimeout(silenceTimer);
  let seconds=5;
  const tick=()=>{
    if(!listening||wordIndex>=ayahs[ayahIndex].words.length)return;
    if(seconds<=0){showHint(true);$("statusText").textContent="A small hint is ready if you need it.";return;}
    $("statusText").textContent="Listening… automatic hint in "+seconds+"s if you need it.";
    seconds--;silenceTimer=setTimeout(tick,1000);
  };
  silenceTimer=setTimeout(tick,1000);
}
function acceptWord() {
  if(wordIndex>=ayahs[ayahIndex].words.length)return;
  wordIndex++;sessionCorrect++;ding();$("feedback").textContent="";$("hintText").textContent="";
  renderWords();updateProgress();
  if(wordIndex>=ayahs[ayahIndex].words.length)finishAyah();
  else { $("statusText").textContent="Correct. Continue with the next word.";resetHintTimer(); }
}
function editDistance(a,b) {
  const row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){let prev=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const old=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=old;}}
  return row[b.length];
}
function nearMatch(heard,expected) {
  if(heard.length<3||expected.length<3)return false;
  return 1-editDistance(heard,expected)/Math.max(heard.length,expected.length)>=.72;
}
function markUnconfirmed(raw, confidence) {
  ayahUnconfirmed++; sessionUnconfirmed++; currentWordUnconfirmed=true; renderWords();
  const expected=ayahs[ayahIndex].words[wordIndex];
  $("feedback").textContent="I couldn't confirm this word. Expected: "+expected+" • Heard: "+raw+". The speech service may have misheard you.";
  $("statusText").textContent="No word was skipped. Try again, or listen to the reference.";
  $("recognitionQuality").textContent=Number.isFinite(confidence)?"Browser confidence: "+Math.round(confidence*100)+"% (not a Tajweed or pronunciation score)":"Your browser does not provide a confidence value.";
  updateProgress();
}
function matchPhrase(tokens) {
  const expected=ayahs[ayahIndex].words.map(normalizeArabic);
  let best={count:0};
  for(let offset=0;offset<tokens.length;offset++) {
    if(tokens[offset]!==expected[wordIndex]) continue;
    let count=0;
    while(offset+count<tokens.length&&wordIndex+count<expected.length&&tokens[offset+count]===expected[wordIndex+count]) count++;
    if(count>best.count) best={count};
  }
  for(let overlap=Math.min(4,wordIndex,tokens.length-1);overlap>0;overlap--) {
    let same=true;
    for(let i=0;i<overlap;i++) if(tokens[i]!==expected[wordIndex-overlap+i]) {same=false;break;}
    if(!same||tokens[overlap]!==expected[wordIndex]) continue;
    let count=0;
    while(overlap+count<tokens.length&&wordIndex+count<expected.length&&tokens[overlap+count]===expected[wordIndex+count]) count++;
    if(count>best.count) best={count};
  }
  return best;
}
function processCandidates(candidates) {
  if(!listening||wordIndex>=ayahs[ayahIndex].words.length) return;
  const choices=candidates.map(item=>{
    const raw=typeof item==="string"?item:item.transcript;
    const confidence=typeof item==="string"?null:item.confidence;
    return {raw,confidence,tokens:normalizeArabic(raw).split(/\s+/).filter(Boolean)};
  }).filter(x=>x.tokens.length);
  if(!choices.length) return;
  choices.forEach(x=>x.match=matchPhrase(x.tokens));
  choices.sort((x,y)=>(y.match.count-x.match.count)||((Number.isFinite(y.confidence)?y.confidence:-1)-(Number.isFinite(x.confidence)?x.confidence:-1)));
  const best=choices[0];
  $("liveTranscript").textContent=best.raw;
  $("recognitionQuality").textContent=Number.isFinite(best.confidence)?"Browser confidence: "+Math.round(best.confidence*100)+"% (not a Tajweed or pronunciation score)":"Your browser does not provide a confidence value.";
  clearTimeout(silenceTimer);
  // Confidence values vary widely by browser and are not a pronunciation grade.
  // Exact transcript matching is the only condition that advances the ayah.
  if(best.match.count>0) {
    currentWordUnconfirmed=false;
    for(let i=0;i<best.match.count;i++) {
      if(!listening||wordIndex>=ayahs[ayahIndex].words.length) break;
      acceptWord();
    }
    if(wordIndex<ayahs[ayahIndex].words.length&&listening) resetHintTimer();
    return;
  }
  markUnconfirmed(best.raw,best.confidence); resetHintTimer();
}
async function playReference() {
  if(!ayahs.length)return;
  stopListening(); $("audioStatus").textContent="Preparing reference recitation…"; $("playReferenceBtn").disabled=true;
  const a=ayahs[ayahIndex],edition=$("reciterSelect").value||"ar.alafasy";
  try {
    let url="";
    try { const j=await fetchJson(API+"/ayah/"+a.globalNumber+"/"+encodeURIComponent(edition)); url=j.data&&j.data.audio||""; } catch (_) {}
    if(!url) url="https://cdn.islamic.network/quran/audio/128/"+encodeURIComponent(edition)+"/"+a.globalNumber+".mp3";
    audio.src=url; audio.load(); audio.currentTime=0; await audio.play();
    $("audioStatus").textContent="Playing reference recitation. Listen, then recite.";
  } catch(e) {
    console.error(e); $("audioStatus").textContent="Could not play this recitation. Check your connection or choose another reciter.";
  } finally { $("playReferenceBtn").disabled=false; }
}
function stopAudio(){audio.pause();try{audio.currentTime=0;}catch(_){}}
function setListeningUI(on){$("listenBtn").textContent=on?"Ⅱ Pause Listening":"🎙 Start Listening";$("listenBtn").classList.toggle("listening",on);$("micState").textContent=on?"Microphone on":"Microphone off";}
function makeRecognition() {
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR)return null;
  const rec=new SR(); rec.lang="ar-SA"; rec.continuous=true; rec.interimResults=true; rec.maxAlternatives=5;
  rec.onstart=()=>{recognitionRestarts=0;$("micState").textContent="Microphone on";};
  rec.onaudiostart=()=>{$("micState").textContent="Hearing audio";};
  rec.onspeechstart=()=>{$("micState").textContent="Hearing speech";};
  rec.onresult=event=>{
    for(let i=event.resultIndex;i<event.results.length;i++) {
      const result=event.results[i];
      if(!result.isFinal) {
        if(result[0]&&result[0].transcript) {$("liveTranscript").textContent=result[0].transcript+" …";$("micState").textContent="Hearing you";}
        continue;
      }
      if(processedResults.has(i))continue;
      processedResults.add(i);
      const alternatives=[];
      for(let n=0;n<result.length;n++) {
        const alt=result[n]; if(alt&&alt.transcript) alternatives.push({transcript:alt.transcript,confidence:alt.confidence});
      }
      processCandidates(alternatives);
    }
  };
  rec.onerror=event=>{
    if(event.error==="no-speech") {$("statusText").textContent="I did not catch speech yet. Continue when ready.";return;}
    if(event.error==="aborted"&&!listening)return;
    const messages={"not-allowed":"Microphone permission is blocked. Allow microphone access in your browser.","service-not-allowed":"Your browser's speech service is unavailable.","audio-capture":"No microphone was detected. Check your device microphone.","network":"Speech recognition needs a working internet connection.","language-not-supported":"This browser does not support Arabic speech recognition."};
    $("statusText").textContent=messages[event.error]||"Listening stopped: "+event.error;
    if(event.error!=="aborted")stopListening();
  };
  rec.onend=()=>{
    if(!listening||recognition!==rec)return;
    processedResults.clear();
    clearTimeout(restartTimer);
    recognitionRestarts++;
    const delay=Math.min(400*Math.pow(2,recognitionRestarts-1),5000);
    $("micState").textContent="Reconnecting…";
    restartTimer=setTimeout(()=>{
      if(!listening||recognition!==rec)return;
      try {rec.start();}
      catch(_) {
        if(recognitionRestarts<5) {
          rec.onend();
        } else {
          listening=false;setListeningUI(false);
          $("statusText").textContent="The browser speech service keeps disconnecting. Check your connection, then tap Start Listening again.";
        }
      }
    },delay);
  };
  return rec;
}
function startListening() {
  if(listening){stopListening();$("statusText").textContent="Listening paused. Your word progress is saved.";return;}
  stopAudio();processedResults=new Set();recognition=makeRecognition();
  if(!recognition){$("statusText").textContent="Voice recognition is not supported here. Try an up-to-date Chrome browser.";return;}
  listening=true;setListeningUI(true);$("statusText").textContent="Listening in Arabic. Recite at your own pace.";resetHintTimer();
  try{recognition.start();}catch(e){console.warn(e);stopListening();$("statusText").textContent="Could not start the microphone. Check permission and try again.";}
}
function stopListening() {
  listening=false;clearTimeout(silenceTimer);clearTimeout(restartTimer);
  if(recognition){const old=recognition;recognition=null;old.onend=null;try{old.stop();}catch(_){}}
  setListeningUI(false);
}
function finishAyah() {
  stopListening();
  const total=ayahs[ayahIndex].words.length,attempts=sessionCorrect+sessionUnconfirmed;
  const accuracy=attempts?Math.round(sessionCorrect/attempts*100):100;
  $("completePanel").classList.remove("hidden");
  $("completeTitle").textContent="Masha Allah! Ayah "+ayahs[ayahIndex].number+" complete!";
  $("scoreText").textContent=total+" words confirmed • "+ayahUnconfirmed+" unclear recognition attempt"+(ayahUnconfirmed===1?"":"s")+". Unclear attempts are not counted as Quran mistakes.";
  $("sessionScoreText").textContent="Session: "+sessionCorrect+" words confirmed • "+sessionUnconfirmed+" unclear recognition attempts.";
  $("nextBtn").textContent=ayahIndex+1<ayahs.length?"Next Ayah →":"Finish Surah";
  $("statusText").textContent="Ayah complete. Take a moment before continuing."; $("wordState").textContent="Ayah complete";
}
function showHome(){stopListening();stopAudio();$("lessonPage").classList.add("hidden");$("homePage").classList.remove("hidden");$("completePanel").classList.add("hidden");window.scrollTo(0,0);}

$("memorizeHomeBtn").addEventListener("click",()=>setMode("memorize"));
$("practiceHomeBtn").addEventListener("click",()=>setMode("practice"));
$("homeBackBtn").addEventListener("click",showHome);
$("listenBtn").addEventListener("click",startListening);
$("playReferenceBtn").addEventListener("click",playReference);
$("reciterSelect").addEventListener("change",()=>{stopAudio();$("audioStatus").textContent="Reciter changed. Tap Listen to hear this ayah.";});
$("repeatAudioBtn").addEventListener("click",()=>{repeatAudio=!repeatAudio;audio.loop=repeatAudio;$("repeatAudioBtn").textContent="Repeat: "+(repeatAudio?"On":"Off");$("repeatAudioBtn").setAttribute("aria-pressed",String(repeatAudio));});
audio.addEventListener("play",()=>{if(listening)stopListening();});
audio.addEventListener("ended",()=>{if(!repeatAudio)$("audioStatus").textContent="Reference finished. Ready for your recitation.";});
audio.addEventListener("error",()=>{$("audioStatus").textContent="Audio could not be loaded. Check your internet connection.";});
$("resetBtn").addEventListener("click",renderAyah);
$("hintBtn").addEventListener("click",()=>showHint(false));
$("revealBtn").addEventListener("click",()=>{if(ayahs.length&&wordIndex<ayahs[ayahIndex].words.length)$("hintText").textContent="Current word: "+ayahs[ayahIndex].words[wordIndex];});
$("nextBtn").addEventListener("click",()=>{if(ayahIndex+1<ayahs.length){ayahIndex++;renderAyah();window.scrollTo(0,0);}else showHome();});
$("surahSearch").addEventListener("input",event=>{const q=event.target.value.trim().toLowerCase();renderSurahs(allSurahs.filter(s=>String(s.number).includes(q)||s.englishName.toLowerCase().includes(q)||s.name.toLowerCase().includes(q)||s.englishNameTranslation.toLowerCase().includes(q)));});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&listening){stopListening();$("statusText").textContent="Listening paused because you left this tab. Tap Start Listening to continue."; }});
window.addEventListener("pagehide",()=>{stopListening();stopAudio();});
setMode("memorize");loadSurahs();
