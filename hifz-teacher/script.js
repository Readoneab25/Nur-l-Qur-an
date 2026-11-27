// Hifz Teacher: Quran text and reference audio use the same AlQuran.cloud source as Nur-l-Qur'an.
// Browser speech recognition tracks words; it does not certify Tajweed.
const API = "https://api.alquran.cloud/v1";
const $ = id => document.getElementById(id);
let allSurahs = [], currentSurah = null, ayahs = [], mode = "memorize";
let ayahIndex = 0, wordIndex = 0, ayahMistakes = 0, sessionMistakes = 0, sessionCorrect = 0;
let recognition = null, listening = false, silenceTimer = null, restartTimer = null;
let repeatAudio = false, processedResults = new Set(), surahCache = new Map(), recitersLoaded = false;
const audio = $("referenceAudio");

async function loadSurahs() {
  try {
    const r = await fetch(API + "/surah");
    if (!r.ok) throw new Error("Surah list request failed");
    const j = await r.json();
    if (j.code !== 200 || !Array.isArray(j.data)) throw new Error("Invalid Surah list");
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
      const r = await fetch(API + "/surah/" + s.number + "/quran-uthmani");
      if (!r.ok) throw new Error("Surah text request failed");
      const j = await r.json();
      if (j.code !== 200 || !j.data || !Array.isArray(j.data.ayahs)) throw new Error("Invalid ayah data");
      data = j.data; surahCache.set(s.number, data);
    }
    currentSurah = data;
    ayahs = data.ayahs.map(a => ({number:a.numberInSurah, globalNumber:a.number, text:a.text, words:a.text.trim().split(/\\s+/).filter(Boolean)}));
    ayahIndex = 0; ayahMistakes = 0; sessionMistakes = 0; sessionCorrect = 0;
    $("homePage").classList.add("hidden"); $("lessonPage").classList.remove("hidden");
    $("modeLabel").textContent = mode === "memorize" ? "MEMORIZE MODE" : "PRACTICE MODE";
    $("lessonInstruction").textContent = mode === "memorize" ? "Recite from memory. Correct words are revealed as you go." : "Follow the words while you recite and practise.";
    renderAyah(); loadReciters(); window.scrollTo(0, 0);
  } catch (e) {
    console.error(e); $("loadStatus").textContent = "Could not load this Surah. Check your connection and try again.";
  }
}
async function loadReciters() {
  if (recitersLoaded) return;
  try {
    const r = await fetch(API + "/edition/format/audio?language=ar");
    if (!r.ok) throw new Error("Reciter list unavailable");
    const j = await r.json();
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
    if (wordIndex < list.length) { const current=makeWord(list[wordIndex],wordIndex); current.classList.add("current-word"); root.append(current); }
  } else {
    $("emptyMessage").classList.add("hidden");
    list.forEach((w,i) => { const el=makeWord(w,i); if(i<wordIndex) el.classList.add("correct"); else if(i===wordIndex) el.classList.add("current-word"); root.append(el); });
  }
}
function updateProgress() {
  const total=ayahs[ayahIndex].words.length, pct=total?Math.round(wordIndex/total*100):0;
  $("progressText").textContent=pct+"%"; $("progressFill").style.width=pct+"%";
  $("progressBar").setAttribute("aria-valuenow",String(pct));
  $("wordCountText").textContent=wordIndex+" of "+total+" words";
  $("mistakeCountText").textContent=ayahMistakes+" mistake"+(ayahMistakes===1?"":"s");
  $("wordState").textContent=wordIndex>=total?"Ayah complete":wordIndex?"Keep going":"Waiting to begin";
}
function renderAyah() {
  stopListening(); stopAudio(); wordIndex=0; ayahMistakes=0; processedResults=new Set();
  const a=ayahs[ayahIndex];
  $("ayahTitle").textContent="Surah "+currentSurah.englishName+" — Ayah "+a.number+" of "+currentSurah.numberOfAyahs;
  $("completePanel").classList.add("hidden"); $("feedback").textContent=""; $("hintText").textContent="";
  $("liveTranscript").textContent="Your recognised words will appear here.";
  $("statusText").textContent="Tap Start Listening when you are ready.";
  $("audioStatus").textContent="Listen to the recitation first, then try it yourself.";
  renderWords(); updateProgress();
}
function normalizeArabic(s) {
  return s.normalize("NFKC").toLowerCase()
    .replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g,"")
    .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ؤ/g,"و").replace(/ئ/g,"ي")
    .replace(/[.,،؛:!?؟۞۩]/g," ").replace(/\\s+/g," ").trim();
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
function markWrong(token,skipped) {
  ayahMistakes++;sessionMistakes++;
  const expected=ayahs[ayahIndex].words[wordIndex];renderWords();
  const el=$("words").querySelector('[data-index="'+wordIndex+'"]');
  if(el){el.classList.remove("current-word");el.classList.add("wrong");}
  if(skipped)$("feedback").textContent="Possible skipped word. Expected: "+expected+" • Heard: "+token;
  else if(nearMatch(normalizeArabic(token),normalizeArabic(expected)))$("feedback").textContent="Very close, but not verified. Expected: "+expected+" • Heard: "+token;
  else $("feedback").textContent="Try that word again. Expected: "+expected+" • Heard: "+token;
  $("statusText").textContent="Not confirmed yet. Repeat the highlighted word.";
  updateProgress();resetHintTimer();
}
function candidateScore(tokens) {
  let p=wordIndex,score=0;
  for(const token of tokens){if(p>=ayahs[ayahIndex].words.length)break;
    const expected=normalizeArabic(ayahs[ayahIndex].words[p]);
    if(token===expected){score+=3;p++;}
    else if(p+1<ayahs[ayahIndex].words.length&&token===normalizeArabic(ayahs[ayahIndex].words[p+1]))score+=.5;
    else score-=1;
  }
  return score;
}
function processCandidates(candidates) {
  if(!listening||wordIndex>=ayahs[ayahIndex].words.length)return;
  const choices=candidates.map(raw=>({raw,tokens:normalizeArabic(raw).split(" ").filter(Boolean)})).filter(x=>x.tokens.length);
  if(!choices.length)return;
  choices.sort((a,b)=>candidateScore(b.tokens)-candidateScore(a.tokens));
  const best=choices[0];$("liveTranscript").textContent=best.raw;clearTimeout(silenceTimer);
  for(const token of best.tokens){
    if(wordIndex>=ayahs[ayahIndex].words.length)break;
    const expected=normalizeArabic(ayahs[ayahIndex].words[wordIndex]);
    if(token===expected){acceptWord();continue;}
    const previous=wordIndex>0?normalizeArabic(ayahs[ayahIndex].words[wordIndex-1]):"";
    if(token===previous)continue;
    let skip=false;
    for(let n=1;n<=2&&wordIndex+n<ayahs[ayahIndex].words.length;n++)if(token===normalizeArabic(ayahs[ayahIndex].words[wordIndex+n]))skip=true;
    markWrong(token,skip);break;
  }
  if(wordIndex<ayahs[ayahIndex].words.length&&listening)resetHintTimer();
}
async function playReference() {
  if(!ayahs.length)return;
  stopListening();$("audioStatus").textContent="Preparing reference recitation…";$("playReferenceBtn").disabled=true;
  try{
    const a=ayahs[ayahIndex],edition=$("reciterSelect").value||"ar.alafasy";
    const r=await fetch(API+"/ayah/"+a.globalNumber+"/"+encodeURIComponent(edition));
    if(!r.ok)throw new Error("Audio request failed");
    const j=await r.json(),url=j.data&&j.data.audio;if(!url)throw new Error("No audio URL returned");
    audio.src=url;audio.load();audio.currentTime=0;await audio.play();
    $("audioStatus").textContent="Playing reference recitation. Listen, then recite.";
  }catch(e){console.error(e);$("audioStatus").textContent="Could not play this recitation. Check your connection and try again.";}
  finally{$("playReferenceBtn").disabled=false;}
}
function stopAudio(){audio.pause();try{audio.currentTime=0;}catch(_){}}
function setListeningUI(on){$("listenBtn").textContent=on?"Ⅱ Pause Listening":"🎙 Start Listening";$("listenBtn").classList.toggle("listening",on);$("micState").textContent=on?"Microphone on":"Microphone off";}
function makeRecognition() {
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return null;
  const rec=new SR();rec.lang="ar-SA";rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=4;
  rec.onresult=event=>{
    const candidates=[];
    for(let i=event.resultIndex;i<event.results.length;i++){
      const result=event.results[i];if(!result.isFinal||processedResults.has(i))continue;
      processedResults.add(i);for(let a=0;a<result.length;a++)if(result[a]&&result[a].transcript)candidates.push(result[a].transcript);
    }
    if(candidates.length)processCandidates(candidates);
    else{const last=event.results[event.results.length-1];if(last&&last[0]&&last[0].transcript){$("liveTranscript").textContent=last[0].transcript+" …";$("micState").textContent="Hearing you";}}
  };
  rec.onerror=event=>{
    if(event.error==="no-speech"){$("statusText").textContent="I did not catch that. Continue when ready.";resetHintTimer();return;}
    if(event.error==="aborted"&&!listening)return;
    const messages={"not-allowed":"Microphone permission is blocked. Allow microphone access in your browser.","service-not-allowed":"Your browser speech service is unavailable.","audio-capture":"No microphone was detected. Check your device microphone.","network":"Speech recognition needs a working internet connection."};
    $("statusText").textContent=messages[event.error]||"Listening stopped: "+event.error;
    if(event.error!=="aborted")stopListening();
  };
  rec.onend=()=>{
    if(!listening||recognition!==rec)return;
    clearTimeout(restartTimer);
    restartTimer=setTimeout(()=>{if(!listening||recognition!==rec)return;try{rec.start();}catch(_){$("statusText").textContent="Browser paused listening. Tap Start Listening to resume.";setListeningUI(false);}},350);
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
  const total=ayahs[ayahIndex].words.length,attempts=sessionCorrect+sessionMistakes;
  const accuracy=attempts?Math.round(sessionCorrect/attempts*100):100;
  $("completePanel").classList.remove("hidden");
  $("completeTitle").textContent="Masha Allah! Ayah "+ayahs[ayahIndex].number+" complete!";
  $("scoreText").textContent=total+" words completed • "+ayahMistakes+" mistake"+(ayahMistakes===1?"":"s")+" on this ayah.";
  $("sessionScoreText").textContent="Session: "+sessionCorrect+" confirmed words • "+accuracy+"% recognition success";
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
