"use strict";
const API="https://api.alquran.cloud/v1";
const $=id=>document.getElementById(id);
let surahs=[],currentHifz=null,hifzWords=[],hifzCursor=0,confirmed=0,alerts=0,tentativeWords=new Set(),flaggedWords=new Set(),recognition=null,listening=false,recognitionGeneration=0,lastAlertAt=0,lastFinalIndex=-1,mismatchStreak=0,scrollFrame=0;
let audioAyahs=[],audioIndex=0,audioSurah=null,audioPlaying=false,audioLoadGeneration=0,audioSeeking=false,userScrolling=false,userScrollTimer=0;
const audioEl=$("surahAudio");
const namesOfAllah = [
  { arabic: "ٱلرَّحْمَـٰنُ", transliteration: "Ar-Rahman", meaning: "The Most Gracious", info: "The One who has mercy upon the entire creation" },
  { arabic: "ٱلرَّحِيمُ", transliteration: "Ar-Rahim", meaning: "The Most Merciful", info: "The One who has special mercy for the believers" },
  { arabic: "ٱلْمَلِكُ", transliteration: "Al-Malik", meaning: "The Sovereign King", info: "The absolute Owner and Ruler of everything" },
  { arabic: "ٱلْقُدُّوسُ", transliteration: "Al-Quddus", meaning: "The Most Holy", info: "Free from all imperfections and defects" },
  { arabic: "ٱلسَّلَـٰمُ", transliteration: "As-Salam", meaning: "The Source of Peace", info: "The One free from any defects or flaws" },
  { arabic: "ٱلْمُؤْمِنُ", transliteration: "Al-Mu'min", meaning: "The Giver of Faith", info: "The One who grants security and faith" },
  { arabic: "ٱلْمُهَيْمِنُ", transliteration: "Al-Muhaymin", meaning: "The Guardian", info: "The One who watches over and protects everything" },
  { arabic: "ٱلْعَزِيزُ", transliteration: "Al-Aziz", meaning: "The Almighty", info: "The Invincible, the All-Powerful" },
  { arabic: "ٱلْجَبَّارُ", transliteration: "Al-Jabbar", meaning: "The Compeller", info: "The One who repairs and reforms" },
  { arabic: "ٱلْمُتَكَبِّرُ", transliteration: "Al-Mutakabbir", meaning: "The Supreme", info: "The One exalted above all creation" },
  { arabic: "ٱلْخَـٰلِقُ", transliteration: "Al-Khaliq", meaning: "The Creator", info: "The One who brings everything into existence" },
  { arabic: "ٱلْبَارِئُ", transliteration: "Al-Bari'", meaning: "The Maker", info: "The One who creates without precedent" },
  { arabic: "ٱلْمُصَوِّرُ", transliteration: "Al-Musawwir", meaning: "The Fashioner", info: "The One who gives shape and form" },
  { arabic: "ٱلْغَفَّارُ", transliteration: "Al-Ghaffar", meaning: "The All-Forgiving", info: "The One who forgives repeatedly" },
  { arabic: "ٱلْقَهَّارُ", transliteration: "Al-Qahhar", meaning: "The Subduer", info: "The One who dominates everything" },
  { arabic: "ٱلْوَهَّابُ", transliteration: "Al-Wahhab", meaning: "The Bestower", info: "The Giver of gifts without expectation" },
  { arabic: "ٱلرَّزَّاقُ", transliteration: "Ar-Razzaq", meaning: "The Provider", info: "The One who sustains and provides" },
  { arabic: "ٱلْفَتَّاحُ", transliteration: "Al-Fattah", meaning: "The Opener", info: "The One who opens the doors of success" },
  { arabic: "ٱلْعَلِيمُ", transliteration: "Al-Alim", meaning: "The All-Knowing", info: "The Knower of all things" },
  { arabic: "ٱلْقَابِضُ", transliteration: "Al-Qabid", meaning: "The Constrictor", info: "The One who constricts provision" },
  { arabic: "ٱلْبَاسِطُ", transliteration: "Al-Basit", meaning: "The Expander", info: "The One who expands provision" },
  { arabic: "ٱلْخَافِضُ", transliteration: "Al-Khafid", meaning: "The Abaser", info: "The One who lowers the proud" },
  { arabic: "ٱلرَّافِعُ", transliteration: "Ar-Rafi'", meaning: "The Exalter", info: "The One who raises the humble" },
  { arabic: "ٱلْمُعِزُّ", transliteration: "Al-Mu'izz", meaning: "The Honorer", info: "The One who grants honor" },
  { arabic: "ٱلْمُذِلُّ", transliteration: "Al-Mudhill", meaning: "The Humiliator", info: "The One who humiliates the arrogant" },
  { arabic: "ٱلسَّمِيعُ", transliteration: "As-Sami'", meaning: "The All-Hearing", info: "The One who hears everything" },
  { arabic: "ٱلْبَصِيرُ", transliteration: "Al-Basir", meaning: "The All-Seeing", info: "The One who sees everything" },
  { arabic: "ٱلْحَكَمُ", transliteration: "Al-Hakam", meaning: "The Judge", info: "The ultimate Arbiter" },
  { arabic: "ٱلْعَدْلُ", transliteration: "Al-Adl", meaning: "The Most Just", info: "Perfectly Just in rulings" },
  { arabic: "ٱللَّطِيفُ", transliteration: "Al-Latif", meaning: "The Most Subtle", info: "The One who is kind and gentle" },
  { arabic: "ٱلْخَبِيرُ", transliteration: "Al-Khabir", meaning: "The All-Aware", info: "Fully aware of everything" },
  { arabic: "ٱلْحَلِيمُ", transliteration: "Al-Halim", meaning: "The Most Forbearing", info: "Patient with sinners" },
  { arabic: "ٱلْعَظِيمُ", transliteration: "Al-Azim", meaning: "The Magnificent", info: "Immense in greatness" },
  { arabic: "ٱلْغَفُورُ", transliteration: "Al-Ghafur", meaning: "The All-Forgiving", info: "Vast in forgiveness" },
  { arabic: "ٱلشَّكُورُ", transliteration: "Ash-Shakur", meaning: "The Most Appreciative", info: "Rewards small deeds greatly" },
  { arabic: "ٱلْعَلِيُّ", transliteration: "Al-Aliyy", meaning: "The Most High", info: "Exalted above all" },
  { arabic: "ٱلْكَبِيرُ", transliteration: "Al-Kabir", meaning: "The Most Great", info: "Immense in majesty" },
  { arabic: "ٱلْحَفِيظُ", transliteration: "Al-Hafiz", meaning: "The Preserver", info: "The One who protects and guards" },
  { arabic: "ٱلْمُقِيتُ", transliteration: "Al-Muqit", meaning: "The Sustainer", info: "The One who provides nourishment" },
  { arabic: "ٱلْحَسِيبُ", transliteration: "Al-Hasib", meaning: "The Reckoner", info: "Sufficient as accountant" },
  { arabic: "ٱلْجَلِيلُ", transliteration: "Al-Jalil", meaning: "The Majestic", info: "Possessor of great majesty" },
  { arabic: "ٱلْكَرِيمُ", transliteration: "Al-Karim", meaning: "The Most Generous", info: "Extremely generous" },
  { arabic: "ٱلرَّقِيبُ", transliteration: "Ar-Raqib", meaning: "The Watchful", info: "Never unaware of anything" },
  { arabic: "ٱلْمُجِيبُ", transliteration: "Al-Mujib", meaning: "The Responsive", info: "Answers prayers" },
  { arabic: "ٱلْوَاسِعُ", transliteration: "Al-Wasi'", meaning: "The All-Encompassing", info: "His knowledge & mercy encompass all" },
  { arabic: "ٱلْحَكِيمُ", transliteration: "Al-Hakim", meaning: "The Most Wise", info: "Perfect in wisdom" },
  { arabic: "ٱلْوَدُودُ", transliteration: "Al-Wadud", meaning: "The Most Loving", info: "Loves His righteous servants" },
  { arabic: "ٱلْمَجِيدُ", transliteration: "Al-Majid", meaning: "The Glorious", info: "Possessor of perfect glory" },
  { arabic: "ٱلْبَاعِثُ", transliteration: "Al-Ba'ith", meaning: "The Resurrector", info: "Will raise the dead" },
  { arabic: "ٱلشَّهِيدُ", transliteration: "Ash-Shahid", meaning: "The Witness", info: "Witness to everything" },
  { arabic: "ٱلْحَقُّ", transliteration: "Al-Haqq", meaning: "The Truth", info: "The Real & True Existence" },
  { arabic: "ٱلْوَكِيلُ", transliteration: "Al-Wakil", meaning: "The Trustee", info: "The best disposer of affairs" },
  { arabic: "ٱلْقَوِيُّ", transliteration: "Al-Qawiyy", meaning: "The Most Strong", info: "Possessor of perfect strength" },
  { arabic: "ٱلْمَتِينُ", transliteration: "Al-Matin", meaning: "The Firm", info: "Steadfast and solid" },
  { arabic: "ٱلْوَلِيُّ", transliteration: "Al-Waliyy", meaning: "The Protecting Friend", info: "Guardian and ally of believers" },
  { arabic: "ٱلْحَمِيدُ", transliteration: "Al-Hamid", meaning: "The Praiseworthy", info: "Worthy of all praise" },
  { arabic: "ٱلْمُحْصِي", transliteration: "Al-Muhsi", meaning: "The Reckoner", info: "Keeps perfect count" },
  { arabic: "ٱلْمُبْدِئُ", transliteration: "Al-Mubdi'", meaning: "The Originator", info: "Begins creation" },
  { arabic: "ٱلْمُعِيدُ", transliteration: "Al-Mu'id", meaning: "The Restorer", info: "Brings back to life" },
  { arabic: "ٱلْمُحْيِى", transliteration: "Al-Muhyi", meaning: "The Giver of Life", info: "Grants life" },
  { arabic: "ٱلْمُمِيتُ", transliteration: "Al-Mumit", meaning: "The Bringer of Death", info: "Takes life" },
  { arabic: "ٱلْحَىُّ", transliteration: "Al-Hayy", meaning: "The Ever-Living", info: "Never dies" },
  { arabic: "ٱلْقَيُّومُ", transliteration: "Al-Qayyum", meaning: "The Self-Subsisting", info: "Sustains everything" },
  { arabic: "ٱلْوَاجِدُ", transliteration: "Al-Wajid", meaning: "The Finder", info: "Never deprived" },
  { arabic: "ٱلْمَاجِدُ", transliteration: "Al-Majid", meaning: "The Noble", info: "Possessor of perfect nobility" },
  { arabic: "ٱلْوَاحِدُ", transliteration: "Al-Wahid", meaning: "The One", info: "Absolutely One" },
  { arabic: "ٱلْأَحَدُ", transliteration: "Al-Ahad", meaning: "The Unique", info: "Indivisible Unity" },
  { arabic: "ٱلصَّمَدُ", transliteration: "As-Samad", meaning: "The Eternal Refuge", info: "All depend on Him" },
  { arabic: "ٱلْقَادِرُ", transliteration: "Al-Qadir", meaning: "The All-Powerful", info: "Complete ability" },
  { arabic: "ٱلْمُقْتَدِرُ", transliteration: "Al-Muqtadir", meaning: "The Determiner", info: "Decides with power" },
  { arabic: "ٱلْمُقَدِّمُ", transliteration: "Al-Muqaddim", meaning: "The Expediter", info: "Brings forward" },
  { arabic: "ٱلْمُؤَخِّرُ", transliteration: "Al-Mu'akhkhir", meaning: "The Delayer", info: "Postpones" },
  { arabic: "ٱلْأَوَّلُ", transliteration: "Al-Awwal", meaning: "The First", info: "Before everything" },
  { arabic: "ٱلْآخِرُ", transliteration: "Al-Akhir", meaning: "The Last", info: "After everything" },
  { arabic: "ٱلظَّاهِرُ", transliteration: "Az-Zahir", meaning: "The Manifest", info: "Clear through signs" },
  { arabic: "ٱلْبَاطِنُ", transliteration: "Al-Batin", meaning: "The Hidden", info: "Hidden from sight" },
  { arabic: "ٱلْوَالِي", transliteration: "Al-Wali", meaning: "The Governor", info: "Rules over all affairs" },
  { arabic: "ٱلْمُتَعَالِي", transliteration: "Al-Muta'ali", meaning: "The Exalted", info: "Above all creation" },
  { arabic: "ٱلْبَرُّ", transliteration: "Al-Barr", meaning: "The Source of Goodness", info: "Kind to His creation" },
  { arabic: "ٱلتَّوَّابُ", transliteration: "At-Tawwab", meaning: "The Acceptor of Repentance", info: "Accepts sincere repentance" },
  { arabic: "ٱلْمُنتَقِمُ", transliteration: "Al-Muntaqim", meaning: "The Avenger", info: "Takes revenge on oppressors" },
  { arabic: "ٱلْعَفُوُّ", transliteration: "Al-Afuww", meaning: "The Pardoner", info: "Pardons completely" },
  { arabic: "ٱلرَّءُوفُ", transliteration: "Ar-Ra'uf", meaning: "The Most Kind", info: "Extremely compassionate" },
  { arabic: "مَالِكُ ٱلْمُلْكِ", transliteration: "Malik al-Mulk", meaning: "Owner of Sovereignty", info: "Absolute Owner of all dominion" },
  { arabic: "ذُو ٱلْجَلَالِ وَٱلْإِكْرَامِ", transliteration: "Dhu al-Jalal wa al-Ikram", meaning: "Lord of Majesty and Honour", info: "Possessor of glory and generosity" },
  { arabic: "ٱلْمُقْسِطُ", transliteration: "Al-Muqsit", meaning: "The Equitable", info: "Perfectly fair" },
  { arabic: "ٱلْجَامِعُ", transliteration: "Al-Jami'", meaning: "The Gatherer", info: "Will gather creation" },
  { arabic: "ٱلْغَنِيُّ", transliteration: "Al-Ghaniyy", meaning: "The Self-Sufficient", info: "Free of need" },
  { arabic: "ٱلْمُغْنِي", transliteration: "Al-Mughni", meaning: "The Enricher", info: "Grants wealth" },
  { arabic: "ٱلْمَانِعُ", transliteration: "Al-Mani'", meaning: "The Preventer", info: "Prevents harm" },
  { arabic: "ٱلضَّارُّ", transliteration: "Ad-Darr", meaning: "The Afflicter", info: "Brings affliction" },
  { arabic: "ٱلنَّافِعُ", transliteration: "An-Nafi'", meaning: "The Benefactor", info: "Grants benefit" },
  { arabic: "ٱلنُّورُ", transliteration: "An-Nur", meaning: "The Light", info: "Light of the heavens and earth" },
  { arabic: "ٱلْهَادِي", transliteration: "Al-Hadi", meaning: "The Guide", info: "Guides to truth" },
  { arabic: "ٱلْبَدِيعُ", transliteration: "Al-Badi'", meaning: "The Incomparable", info: "Originator without model" },
  { arabic: "ٱلْبَاقِي", transliteration: "Al-Baqi", meaning: "The Everlasting", info: "Never ends" },
  { arabic: "ٱلْوَارِثُ", transliteration: "Al-Warith", meaning: "The Inheritor", info: "Everything returns to Him" },
  { arabic: "ٱلرَّشِيدُ", transliteration: "Ar-Rashid", meaning: "The Guide to the Right Path", info: "Perfect in guidance" },
  { arabic: "ٱلصَّبُورُ", transliteration: "As-Sabur", meaning: "The Most Patient", info: "Does not hasten punishment" }
]
const cache={get(k){try{return localStorage.getItem("nurquran:"+k)}catch(_){return null}},set(k,v){try{localStorage.setItem("nurquran:"+k,v)}catch(_){}}};
async function getJson(url){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),18000);try{const r=await fetch(url,{signal:ctl.signal});if(!r.ok)throw Error("HTTP "+r.status);const j=await r.json();if(j.code!==200)throw Error(j.status||"API error");return j.data}catch(e){throw e}finally{clearTimeout(timer)}}
function safeText(el,value){el.textContent=value==null?"":String(value)}
function setPage(id){document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active-page",p.id===id));document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.page===id));if(id!=="hifzPage")stopListening();window.scrollTo({top:0,behavior:"auto"})}
document.querySelectorAll(".nav-btn").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));
function option(s){const o=document.createElement("option");o.value=s.number;o.textContent=s.number+". "+s.englishName+" — "+s.name;return o}
async function init(){
 try{surahs=await getJson(API+"/surah");["hifzSurah","readSurah","audioSurah"].forEach(id=>{const sel=$(id);sel.replaceChildren(...surahs.map(option))});safeText($("readerStatus"),"114 Surahs available.");await openHifzSurah(1);await openReaderSurah(1);safeText($("audioStatus"),"114 Surahs ready. Select a reciter and press play.");renderNames(namesOfAllah)}
 catch(e){console.error(e);safeText($("readerStatus"),"Could not load the Surah catalogue. Check your connection and reload.");safeText($("hifzStatus"),"Could not load Surahs. Please check your connection.");renderNames(namesOfAllah)}
}
async function getSurah(n,edition="quran-uthmani"){const key="surah-"+n+"-"+edition;const saved=cache.get(key);if(saved){try{return JSON.parse(saved)}catch(_){}}const data=await getJson(API+"/surah/"+n+"/"+edition);cache.set(key,JSON.stringify(data));return data}
function norm(s){return String(s).normalize("NFKD").toLowerCase().replace(/\p{M}/gu,"").replace(/[\u0640\u06D6-\u06ED\u08D3-\u08FF]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/ى/g,"ي").replace(/[۞۩،؛,.!?؟:ــ]/g," ").replace(/[\u200c\u200d\u200e\u200f]/g,"").replace(/\s+/g," ").trim()}
function editDistance(a,b){if(Math.abs(a.length-b.length)>1)return 2;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=row}return prev[b.length]}
function speechTokenQuality(a,b){if(a===b)return 2;if(a&&b&&a.length>=4&&b.length>=4&&editDistance(a,b)===1)return 1;return 0}
function speechSequenceMatch(tokens,position){
 const result={matched:[],tentative:[],missing:[],unexpected:[],end:position};
 let i=0,j=position,guard=0;
 while(i<tokens.length&&j<hifzWords.length&&guard++<tokens.length+8){
  const heard=tokens[i],target=hifzWords[j].normalized,q=speechTokenQuality(heard,target);
  if(q){result.matched.push({index:j,heard:tokens[i],quality:q});if(q===1)result.tentative.push(j);i++;j++;continue}
  // A word may be split into multiple ASR tokens or multiple Quran tokens may be joined.
  let joined=heard,joinCount=1,joinedTarget=false;
  while(joinCount<3&&i+joinCount<tokens.length){joined+=tokens[i+joinCount];joinCount++;if(joined===target){i+=joinCount;j++;result.matched.push({index:j-1,heard:joined,quality:2});joinedTarget=true;break}}
  if(joinedTarget)continue;
  let targetJoined=target,targetCount=1,splitTarget=false;
  while(targetCount<3&&j+targetCount<hifzWords.length){targetJoined+=hifzWords[j+targetCount].normalized;targetCount++;if(targetJoined===heard){for(let k=0;k<targetCount;k++)result.matched.push({index:j+k,heard,quality:2});i++;j+=targetCount;splitTarget=true;break}}
  if(splitTarget)continue;
  // If the next spoken token matches, flag the omitted Quran word instead of silently
  // treating the wrong position as correct.
  if(i+1<tokens.length&&speechTokenQuality(tokens[i+1],hifzWords[j+1]?.normalized||"")===2){result.missing.push(j);j++;continue}
  // Ignore one stray ASR token only when the current expected word immediately follows it.
  if(i===0&&tokens.length>1&&speechTokenQuality(tokens[i+1],target)===2){result.unexpected.push(tokens[i]);i++;continue}
  break;
 }
 result.end=j;
 return result;
}
function vibrateMistake(){if(!$("vibrationToggle").checked||typeof navigator.vibrate!=="function")return;const now=Date.now();if(now-lastAlertAt<1400)return;lastAlertAt=now;try{navigator.vibrate(65)}catch(_){}}
function makeWordMap(){hifzWords=[];currentHifz.ayahs.forEach((a,ai)=>a.text.trim().split(/\s+/).filter(Boolean).forEach((word,wi)=>hifzWords.push({text:word,normalized:norm(word),ayahIndex:ai,wordIndex:wi,global:a.number,ayahNumber:a.numberInSurah})))}
async function openHifzSurah(n){stopListening();safeText($("hifzStatus"),"Loading Surah…");try{currentHifz=await getSurah(n);makeWordMap();hifzCursor=0;confirmed=0;alerts=0;tentativeWords=new Set();flaggedWords=new Set();safeText($("hifzTitle"),currentHifz.englishName+" • "+currentHifz.name);renderHifz();updateHifzProgress();safeText($("hifzStatus"),"Surah loaded. Start continuous listening when ready.");}catch(e){console.error(e);safeText($("hifzStatus"),"Could not load this Surah. Check your connection.")}}
function renderHifz(){const root=$("hifzMushaf");root.replaceChildren();if(!currentHifz)return;const hidden=$("hideText").checked;let globalIndex=0;currentHifz.ayahs.forEach((a,ai)=>{const wrap=document.createElement("span");wrap.className="mushaf-ayah";a.text.trim().split(/\s+/).filter(Boolean).forEach((word,wi)=>{const wordGlobalIndex=globalIndex++;const span=document.createElement("span");span.className="mushaf-word";span.dataset.index=wordGlobalIndex;if(flaggedWords.has(wordGlobalIndex))span.classList.add("flagged");else if(wordGlobalIndex<hifzCursor)span.classList.add(tentativeWords.has(wordGlobalIndex)?"tentative":"confirmed");else if(wordGlobalIndex===hifzCursor)span.classList.add("expected");if(hidden&&wordGlobalIndex>=hifzCursor)span.textContent="•••";else span.textContent=word;wrap.append(span,document.createTextNode(" "));});const marker=document.createElement("span");marker.className="ayah-marker";marker.textContent=a.numberInSurah;wrap.append(marker,document.createTextNode(" "));root.append(wrap);});highlightCurrent()}
window.addEventListener("scroll",()=>{userScrolling=true;clearTimeout(userScrollTimer);userScrollTimer=setTimeout(()=>{userScrolling=false},850)},{passive:true});
function scrollToCurrentWord(){if(!$("autoScroll").checked||!listening||userScrolling||scrollFrame)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;const el=$("hifzMushaf").querySelector('[data-index="'+hifzCursor+'"]');if(!el)return;const rect=el.getBoundingClientRect(),nav=document.querySelector(".main-nav"),navRect=nav?.getBoundingClientRect(),navIsBottom=nav&&getComputedStyle(nav).position==="fixed"&&navRect.top>window.innerHeight/2;const topLimit=Math.max(88,document.querySelector(".topbar")?.getBoundingClientRect().height+16||104),bottomLimit=window.innerHeight-(navIsBottom?navRect.height+28:88);let delta=0;if(rect.top<topLimit)delta=rect.top-topLimit;else if(rect.bottom>bottomLimit)delta=rect.bottom-bottomLimit;if(Math.abs(delta)>3)window.scrollBy({top:delta,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})})}
function highlightCurrent(){const root=$("hifzMushaf");root.querySelectorAll(".mushaf-word").forEach(el=>{const i=Number(el.dataset.index);el.classList.toggle("confirmed",i<hifzCursor&&!tentativeWords.has(i)&&!flaggedWords.has(i));el.classList.toggle("tentative",tentativeWords.has(i));el.classList.toggle("flagged",flaggedWords.has(i));el.classList.toggle("expected",i===hifzCursor)});scrollToCurrentWord()}
function updateHifzWordHighlights(previousCursor){const root=$("hifzMushaf");for(let i=previousCursor;i<=hifzCursor;i++){const el=root.querySelector('[data-index="'+i+'"]');if(!el)continue;el.classList.toggle("confirmed",i<hifzCursor&&!tentativeWords.has(i));el.classList.toggle("tentative",tentativeWords.has(i));el.classList.toggle("expected",i===hifzCursor)}scrollToCurrentWord()}
function updateHifzProgress(){showExpectedWord();const total=hifzWords.length,pct=total?Math.round(hifzCursor/total*100):0;safeText($("hifzPercent"),pct+"%");$("hifzProgress").style.width=pct+"%";safeText($("positionText"),hifzCursor<total?"Ayah "+hifzWords[hifzCursor].ayahNumber+" • Word "+(hifzWords[hifzCursor].wordIndex+1):"Surah complete");safeText($("confirmedText"),confirmed+" words followed");safeText($("alertText"),alerts+" alerts");if(hifzCursor>=total){stopListening();safeText($("hifzStatus"),"Masha Allah. You reached the end of this Surah.");safeText($("listenState"),"COMPLETE")}}
function showExpectedWord(){const word=hifzWords[hifzCursor];safeText($("expectedWordLine"),word?word.text:"Surah complete");}
function showHeardFeedback(match){const labels=[];if(match.matched.length)labels.push("Matched: "+match.matched.map(x=>hifzWords[x.index]?.text||"").filter(Boolean).join(" "));if(match.missing.length)labels.push("Skipped in recitation: "+match.missing.map(i=>hifzWords[i]?.text||"").filter(Boolean).join(" "));if(match.unexpected.length)labels.push("Extra heard: "+match.unexpected.join(" "));safeText($("heardFeedback"),labels.join(" · ")||"No clear Quran word matched yet.");}
function processSpeech(transcript){if(!listening||hifzCursor>=hifzWords.length)return;const heard=norm(transcript).split(" ").filter(Boolean);if(!heard.length)return;safeText($("heardText"),transcript);const previousCursor=hifzCursor;const match=speechSequenceMatch(heard,hifzCursor);showHeardFeedback(match);
 if(match.matched.length){mismatchStreak=0;for(const index of match.tentative)tentativeWords.add(index);for(const index of match.missing)flaggedWords.add(index);const lastMatched=match.matched[match.matched.length-1].index;hifzCursor=Math.max(hifzCursor,lastMatched+1);confirmed+=match.matched.filter(x=>x.quality===2).length;for(const index of match.matched.map(x=>x.index))flaggedWords.delete(index);if(recognition)updateSpeechHints(recognition);safeText($("listenState"),match.missing.length?"REVIEW":match.tentative.length?"CHECK CLOSE MATCH":"FOLLOWING");updateHifzWordHighlights(previousCursor);updateHifzProgress();showExpectedWord();if(match.missing.length)safeText($("hifzStatus"),"A word may have been skipped. The expected Quran word is marked red; check it before continuing.");else if(match.tentative.length)safeText($("hifzStatus"),"A close Arabic match was heard. Amber words need review; they are not confirmed as exact.");else safeText($("hifzStatus"),"Following your recitation at Ayah "+(hifzWords[hifzCursor]?.ayahNumber||"end")+".");return}
 const target=hifzWords[hifzCursor]?.normalized||"";const near=heard.some(t=>t.length>=4&&target.length>=4&&editDistance(t,target)<=1);if(near){mismatchStreak=0;safeText($("listenState"),"UNCERTAIN");safeText($("hifzStatus"),"The microphone heard a close version of the expected word. No vibration was sent; repeat the phrase if needed.");return}if(heard.every(t=>t.length<3))return;mismatchStreak++;if(mismatchStreak<2){safeText($("listenState"),"CHECKING");safeText($("hifzStatus"),"Checking a possible mismatch. Waiting for another clear result before alerting.");return}mismatchStreak=0;alerts++;vibrateMistake();safeText($("hifzStatus"),"Possible mismatch near Ayah "+hifzWords[hifzCursor].ayahNumber+". The next expected word remains visible; speech recognition can be wrong.");safeText($("listenState"),"CHECK WORD");updateHifzProgress();showExpectedWord();
}
function makeSpeech(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return null;const rec=new SR();rec.lang="ar-SA";rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=5;updateSpeechHints(rec);
 rec.onstart=()=>{lastFinalIndex=-1;mismatchStreak=0;safeText($("listenState"),"LISTENING")};
 rec.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const result=e.results[i];const options=Array.from(result).map(x=>x.transcript).filter(Boolean);if(!result.isFinal){const interim=options[0]||"";if(interim)safeText($("heardText"),interim+" …");continue}if(i<=lastFinalIndex)continue;lastFinalIndex=i;let best=options[0]||"";let bestScore=-Infinity;for(const candidate of options){const tokens=norm(candidate).split(" ").filter(Boolean);const match=speechSequenceMatch(tokens,hifzCursor);const score=match.matched.reduce((sum,x)=>sum+(x.quality===2?12:3),0)-match.missing.length*5-match.unexpected.length*2;if(score>bestScore){bestScore=score;best=candidate}}if(best)processSpeech(best)}};
 rec.onerror=e=>{if(e.error==="no-speech")return;safeText($("hifzStatus"),({ "not-allowed":"Microphone permission denied. Allow microphone access in browser settings.","service-not-allowed":"Speech recognition is unavailable in this browser.","audio-capture":"No microphone was found.","network":"Arabic speech recognition needs an internet connection.","language-not-supported":"Arabic speech recognition is not supported here."})[e.error]||"Listening error: "+e.error);stopListening()};
 rec.onend=()=>{if(listening&&recognition===rec){const gen=recognitionGeneration;setTimeout(()=>{if(listening&&recognition===rec&&gen===recognitionGeneration){try{rec.start()}catch(_){stopListening();safeText($("hifzStatus"),"The speech service disconnected. Tap Start to reconnect.")}}},650)}};
 return rec}
function isStandaloneApp(){return window.matchMedia("(display-mode: standalone)").matches||window.matchMedia("(display-mode: fullscreen)").matches||window.navigator.standalone===true}
let portraitLockAttempted=false;
function syncOrientationNotice(){const notice=$("orientationNotice");if(!notice)return;const landscape=window.matchMedia("(orientation: landscape) and (max-height: 600px)").matches;notice.hidden=!landscape}
function requestPortraitMode(){if(!isStandaloneApp()||portraitLockAttempted)return;portraitLockAttempted=true;try{if(screen.orientation&&typeof screen.orientation.lock==="function"){screen.orientation.lock("portrait-primary").catch(()=>{try{screen.orientation.lock("portrait").catch(()=>{})}catch(_){}})}}catch(_){}}
function startListening(){requestPortraitMode();if(listening){stopListening();return}if(!hifzWords.length)return;if(!navigator.onLine){safeText($("hifzStatus"),"Internet is required by this browser speech-recognition service. Reconnect and try again.");return}audioEl.pause();const rec=makeSpeech();if(!rec){safeText($("hifzStatus"),"Your browser does not support speech recognition. Use a recent Chrome-based browser.");return}recognition=rec;recognitionGeneration++;lastFinalIndex=-1;mismatchStreak=0;listening=true;$("startHifz").disabled=true;$("stopHifz").disabled=false;safeText($("listenState"),"STARTING");safeText($("hifzStatus"),navigator.vibrate?"Listening continuously. Recite naturally; a short vibration marks a possible mismatch.":"Listening continuously. This browser does not expose phone vibration; mismatch feedback will be shown on screen.");try{rec.start()}catch(e){stopListening();safeText($("hifzStatus"),"Could not start the microphone. Check permission.")}}
function stopListening(){listening=false;recognitionGeneration++;const old=recognition;recognition=null;if(old){old.onend=null;try{old.stop()}catch(_){}}$("startHifz").disabled=false;$("stopHifz").disabled=true;if($("listenState"))safeText($("listenState"),"PAUSED")}
function openMushafReader(data,translation){const root=$("readerMushaf");root.replaceChildren();data.ayahs.forEach((a,i)=>{const wrap=document.createElement("div");wrap.className="reader-ayah";const arabic=document.createElement("div");arabic.className="mushaf";arabic.textContent=a.text+" ";const marker=document.createElement("span");marker.className="ayah-marker";marker.textContent=a.numberInSurah;arabic.append(marker);wrap.append(arabic);if(translation?.ayahs?.[i]){const en=document.createElement("p");en.className="translation";en.textContent=translation.ayahs[i].text;en.hidden=!$("translationToggle").checked;wrap.append(en)}root.append(wrap)})}
async function openReaderSurah(n){safeText($("readerStatus"),"Loading Arabic text and translation…");try{const [ar,en]=await Promise.all([getSurah(n),getSurah(n,"en.sahih")]);safeText($("readerTitle"),ar.englishName+" • "+ar.name);safeText($("readerMeta"),ar.numberOfAyahs+" Ayahs • "+ar.revelationType+" • Uthmani script");openMushafReader(ar,en);safeText($("readerStatus"),"Surah loaded. Arabic text is shown from AlQuran.cloud.");}catch(e){console.error(e);safeText($("readerStatus"),"Could not load this Surah. Please check your internet connection.")}}
function renderNames(list){const root=$("namesGrid");root.replaceChildren();list.forEach((n,i)=>{const card=document.createElement("article");card.className="name-card";const ar=document.createElement("div");ar.className="arabic-name";ar.textContent=n.arabic;const trans=document.createElement("strong");trans.textContent=(i+1)+". "+n.transliteration;const meaning=document.createElement("div");meaning.className="meaning";meaning.textContent=n.meaning;const info=document.createElement("small");info.textContent=n.info||"";card.append(ar,trans,meaning,info);root.append(card)});safeText($("namesCount"),list.length+" of 99 Names")}
function formatTime(s){if(!Number.isFinite(s))return"0:00";return Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0")}
function audioUrl(n,edition){return "https://cdn.islamic.network/quran/audio-surah/128/"+encodeURIComponent(edition)+"/"+Number(n)+".mp3"}
async function loadAudioSurah(n,autoplay=false){stopSurahAudio();const generation=++audioLoadGeneration;audioSurah=surahs.find(s=>s.number===Number(n));if(!audioSurah)return;audioIndex=Number(n)-1;safeText($("audioStatus"),"Loading full-Surah recitation…");safeText($("audioNowTitle"),audioSurah.englishName+" • "+audioSurah.name);safeText($("audioNowMeta"),"Complete Surah • "+audioSurah.number+" of 114");safeText($("playlistTitle"),"Surah playback queue");safeText($("audioCurrentTime"),"0:00");safeText($("audioDuration"),"0:00");$("audioSeek").value="0";$("audioProgress").style.width="0%";renderPlaylist();let started=false;audioEl.oncanplay=()=>{if(generation!==audioLoadGeneration||started)return;safeText($("audioStatus"),"Full-Surah recording ready. Ayah transitions are preserved in the original recitation.");if(autoplay){started=true;playLoadedAudio()}};audioEl.src=audioUrl(n,$("audioReciter").value);audioEl.load();}
function renderPlaylist(){const root=$("audioPlaylist");root.replaceChildren();const current=audioSurah?audioSurah.number:1;for(let n=Math.max(1,current-2);n<=Math.min(114,current+2);n++){const s=surahs.find(x=>x.number===n);if(!s)continue;const row=document.createElement("div");row.className="playlist-item"+(n===current?" active":"");const label=document.createElement("span");label.textContent=n+". "+s.englishName+" — "+s.name;const play=document.createElement("button");play.textContent="▶";play.addEventListener("click",()=>{$("audioSurah").value=String(n);loadAudioSurah(n,true)});row.append(label,play);root.append(row)}}
function playLoadedAudio(){audioEl.play().then(()=>{audioPlaying=true;$("audioPlay").textContent="Ⅱ"}).catch(()=>safeText($("audioStatus"),"Tap play again when the recording is ready."))}
function playAudioIndex(i){const n=Math.max(1,Math.min(114,i+1));$("audioSurah").value=String(n);loadAudioSurah(n,true)}
function stopSurahAudio(){audioLoadGeneration++;audioEl.oncanplay=null;audioEl.pause();audioEl.removeAttribute("src");audioEl.load();audioPlaying=false;$("audioPlay").textContent="▶"}
function toggleAudio(){if(!audioSurah){loadAudioSurah($("audioSurah").value,true);return}if(audioEl.paused)playLoadedAudio();else{audioEl.pause();audioPlaying=false;$("audioPlay").textContent="▶"}}
audioEl.addEventListener("timeupdate",()=>{if(!Number.isFinite(audioEl.duration)||audioEl.duration<=0)return;const p=audioEl.currentTime/audioEl.duration;$("audioProgress").style.width=(p*100)+"%";$("audioSeek").value=String(Math.round(p*1000));safeText($("audioCurrentTime"),formatTime(audioEl.currentTime));safeText($("audioDuration"),formatTime(audioEl.duration));if(!audioSeeking)$("audioSeek").value=String(Math.round(p*1000))});
$("audioSeek").addEventListener("pointerdown",()=>audioSeeking=true);$("audioSeek").addEventListener("pointerup",()=>audioSeeking=false);$("audioSeek").addEventListener("change",()=>audioSeeking=false);$("audioSeek").addEventListener("input",()=>{audioSeeking=true;if(Number.isFinite(audioEl.duration)&&audioEl.duration>0)audioEl.currentTime=Number($("audioSeek").value)/1000*audioEl.duration});
audioEl.addEventListener("play",()=>{audioPlaying=true;$("audioPlay").textContent="Ⅱ"});
audioEl.addEventListener("pause",()=>{audioPlaying=false;$("audioPlay").textContent="▶"});
audioEl.addEventListener("ended",()=>{audioPlaying=false;$("audioPlay").textContent="▶";if($("audioRepeat").checked){audioEl.currentTime=0;playLoadedAudio();return}if($("audioAutoNext").checked&&audioSurah&&audioSurah.number<114){playAudioIndex(audioSurah.number);return}safeText($("audioStatus"),"Surah finished.");renderPlaylist()});
audioEl.addEventListener("error",()=>{if(audioEl.src)safeText($("audioStatus"),"This full-Surah recording could not be loaded. Check your connection or choose another reciter.")});
$("hifzSurah").addEventListener("change",e=>openHifzSurah(e.target.value));
$("readSurah").addEventListener("change",e=>openReaderSurah(e.target.value));
$("audioSurah").addEventListener("change",e=>loadAudioSurah(e.target.value));
$("audioReciter").addEventListener("change",()=>{if(audioSurah){const resume=!audioEl.paused;loadAudioSurah(audioSurah.number,resume)}});
$("memorizeMode").addEventListener("click",()=>{$("memorizeMode").classList.add("selected");$("followMode").classList.remove("selected");$("hideText").checked=true;renderHifz()});
$("followMode").addEventListener("click",()=>{$("followMode").classList.add("selected");$("memorizeMode").classList.remove("selected");$("hideText").checked=false;renderHifz()});
$("hideText").addEventListener("change",renderHifz);
$("showHifzText").addEventListener("click",()=>{$("hideText").checked=!$("hideText").checked;$("showHifzText").textContent=$("hideText").checked?"Reveal text":"Hide remaining text";renderHifz()});
$("startHifz").addEventListener("click",startListening);$("stopHifz").addEventListener("click",stopListening);
$("translationToggle").addEventListener("change",()=>document.querySelectorAll(".translation").forEach(p=>p.hidden=!$("translationToggle").checked));
$("readerLarge").addEventListener("change",e=>document.body.classList.toggle("large-arabic",e.target.checked));
$("readerTop").addEventListener("click",()=>$("readerMushaf").scrollIntoView({behavior:"smooth",block:"start"}));
$("namesSearch").addEventListener("input",e=>{const q=e.target.value.toLowerCase().trim();renderNames(namesOfAllah.filter(n=>[n.arabic,n.transliteration,n.meaning,n.info].some(v=>String(v||"").toLowerCase().includes(q))))});
$("audioPlay").addEventListener("click",toggleAudio);$("audioPrev").addEventListener("click",()=>playAudioIndex((audioSurah?audioSurah.number:1)-2));$("audioNext").addEventListener("click",()=>playAudioIndex(audioSurah?audioSurah.number:0));
window.addEventListener("pagehide",()=>{stopListening();stopSurahAudio()});document.addEventListener("visibilitychange",()=>{if(document.hidden&&listening){stopListening();safeText($("hifzStatus"),"Listening paused because you left this page.")}});
let deferredInstallPrompt=null;
function setupPwa(){if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(err=>console.warn("Offline shell registration failed",err)))}const button=$("appInstallBtn");if(!button)return;const standalone=window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;if(standalone){button.hidden=true;return}window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();deferredInstallPrompt=event;button.hidden=false});button.addEventListener("click",async()=>{if(!deferredInstallPrompt){safeText($("hifzStatus"),"To install, open Chrome's menu and choose Add to Home screen or Install app.");return}deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;button.hidden=true});window.addEventListener("appinstalled",()=>{button.hidden=true;deferredInstallPrompt=null})}
window.addEventListener("pointerdown",requestPortraitMode,{once:true,passive:true});
window.addEventListener("orientationchange",syncOrientationNotice,{passive:true});
window.addEventListener("resize",syncOrientationNotice,{passive:true});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){portraitLockAttempted=false;requestPortraitMode();syncOrientationNotice()}});
syncOrientationNotice();
setupPwa();
init();