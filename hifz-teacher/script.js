"use strict";
/* Temporary bootstrap: load the last known-good Hifz Teacher script
   from commit a88ad6b so the app works while the full file is restored. */
(function () {
  var s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/gh/Readoneab25/Nur-l-Qur-an@a88ad6b6978413356557de7bd1d4d1aa014192a8/hifz-teacher/script.js";
  s.async = false;
  s.onerror = function () {
    var status = document.getElementById("hifzStatus");
    if (status) {
      status.textContent = "Could not load the Hifz script from CDN. Check your connection and refresh.";
    }
    console.error("Failed to load Hifz Teacher script from jsDelivr");
  };
  document.head.appendChild(s);
})();
