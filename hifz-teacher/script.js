"use strict";
/* fixed-2026-11-27: confirmedWords guard, playlist seed, audio tab refresh */
const API="https://api.alquran.cloud/v1";
const $=id=>document.getElementById(id);
let surahs=[],currentHifz=null,hifzWords=[],hifzCursor=0,confirmed=0,alerts=0,confirmedWords=new Set(),tentativeWords=new Set(),flaggedWords=new Set(),recognition=null,listening=false,recognitionGeneration=0,lastAlertAt=0,lastFinalIndex=-1,mismatchStreak=0,scrollFrame=0;
let audioAyahs=[],audioIndex=0,audioSurah=null,audioPlaying=false,audioLoadGeneration=0,audioSeeking=false;
const audioEl=$("surahAudio");
console.error("SCRIPT_RESTORE_INCOMPLETE - full file will follow");
