"use strict";
/* continuous-flow.js — keep listening across ayahs; less stop-and-wait feel */
(function () {
  function improve() {
    if (typeof makeSpeech !== "function" || typeof processSpeech !== "function") {
      setTimeout(improve, 80);
      return;
    }

    var originalMakeSpeech = makeSpeech;
    window.makeSpeech = function () {
      var rec = originalMakeSpeech();
      if (!rec) return null;

      rec.continuous = true;
      rec.interimResults = true;
      try { rec.maxAlternatives = 5; } catch (_) {}

      rec.onend = function () {
        if (!listening || recognition !== rec) return;
        var gen = recognitionGeneration;
        // Short gap so ayah boundaries feel continuous
        setTimeout(function () {
          if (listening && recognition === rec && gen === recognitionGeneration) {
            try { rec.start(); }
            catch (_) {
              setTimeout(function () {
                if (listening && recognition === rec && gen === recognitionGeneration) {
                  try { rec.start(); } catch (e2) {
                    stopListening();
                    var st = document.getElementById("hifzStatus");
                    if (st) st.textContent = "Speech service paused. Tap Start to continue listening.";
                  }
                }
              }, 200);
            }
          }
        }, 180);
      };

      return rec;
    };

    var originalProcess = processSpeech;
    window.processSpeech = function (transcript) {
      if (!listening || hifzCursor >= hifzWords.length) return;
      var before = hifzCursor;
      originalProcess(transcript);

      var st = document.getElementById("hifzStatus");
      var pill = document.getElementById("listenState");
      if (!st) return;

      var t = st.textContent || "";
      if (/Waiting for another clear result/i.test(t) || /Checking a possible mismatch/i.test(t)) {
        st.textContent = "Still listening — keep reciting through the next ayahs. Checking a possible mismatch in the background.";
        if (pill) { pill.textContent = "LISTENING"; pill.classList.add("listening"); }
      } else if (/Possible mismatch near Ayah/i.test(t)) {
        st.textContent = t.replace(
          /Possible mismatch near Ayah (\d+)\..*/,
          "Possible mismatch near Ayah $1 — keep going; the word is marked. Speech recognition can be wrong."
        );
      } else if (/repeat the phrase if needed/i.test(t)) {
        st.textContent = "Close match heard — you can keep reciting; no need to stop.";
      } else if (/A word may have been skipped/i.test(t)) {
        st.textContent = "A word may have been skipped (marked). Keep reciting; the cursor stays on the expected word.";
      } else if (hifzCursor > before && hifzCursor < hifzWords.length) {
        var w = hifzWords[hifzCursor];
        st.textContent = "Following continuously · Ayah " + (w ? w.ayahNumber : "?") + " — keep reciting, do not wait.";
        if (pill) { pill.textContent = "LISTENING"; pill.classList.add("listening"); }
      }
    };

    var startBtn = document.getElementById("startHifz");
    if (startBtn && !startBtn.dataset.continuousHook) {
      startBtn.dataset.continuousHook = "1";
      startBtn.addEventListener("click", function () {
        setTimeout(function () {
          if (!listening) return;
          var st = document.getElementById("hifzStatus");
          var pill = document.getElementById("listenState");
          if (st) {
            st.textContent = "Listening across the whole Surah — recite ayah after ayah without stopping. Mismatches are marked; you do not need to wait for confirmation.";
          }
          if (pill) { pill.textContent = "LISTENING"; pill.classList.add("listening"); }
        }, 400);
      });
    }

    console.info("[Nur-l-Qur'an] Continuous multi-ayah listening improvements active");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", improve);
  else improve();
})();
