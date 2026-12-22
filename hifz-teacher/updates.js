"use strict";
/* Updates.
   Web / installed web app: files update themselves; this adds a clear "new version" banner.
   Real app (later): small updates arrive over the air; version.json can also demand a store update
   (storeMinBuild) or block very old builds (minSupportedBuild). Edit hifz-teacher/version.json to ship a notice. */
(function (root) {
  const el = id => document.getElementById(id);
  const NOTES = {
    8: ["Prayer times with adhan, Qibla, azkar and tasbih", "Home with your history, favorites and playlists", "Offline recitations, background sounds and a studio sound enhancer", "Nur-l-Qur'an Plus preview"]
  };
  let remote = null, dismissedBuild = 0;

  async function fetchRemote() {
    const r = await fetch("./version.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw Error("HTTP " + r.status);
    return r.json();
  }
  function banner(text, label, fn) {
    const b = el("updateBanner"); if (!b) return;
    el("updateText").textContent = text; const btn = el("updateBtn"); btn.textContent = label; btn.onclick = fn; b.hidden = false;
  }
  function hideBanner() { const b = el("updateBanner"); if (b) b.hidden = true; }
  function reloadNow() { try { navigator.serviceWorker.getRegistration().then(r => r && r.update()); } catch (_) {} setTimeout(() => location.reload(), 150); }

  function forced(v) {
    let o = el("forceUpdate");
    if (!o) { o = document.createElement("div"); o.id = "forceUpdate"; o.innerHTML = '<div><h2>Update required</h2><p id="fuText"></p><button class="primary-btn" id="fuBtn" type="button">Update</button></div>'; document.body.append(o); }
    el("fuText").textContent = (v.message || "This version is no longer supported. Please update to continue.");
    el("fuBtn").onclick = () => { if (Platform.isNative) { if (!Platform.openStore()) el("fuText").textContent = "Open the Play Store and update Nur-l-Qur'an."; } else reloadNow(); };
    o.hidden = false;
  }
  function decide(v) {
    remote = v;
    if (v.minSupportedBuild > Platform.build) return forced(v);
    if (Platform.isNative && v.storeMinBuild > Platform.build && dismissedBuild !== v.build) {
      banner("A major update is available in the store.", "Update", () => { if (!Platform.openStore()) banner("Open the Play Store to update.", "OK", hideBanner); });
      return;
    }
    if (v.build > Platform.build) banner((v.message || "A new version is ready."), "Update now", reloadNow);
    else hideBanner();
  }
  async function check() {
    if (!navigator.onLine) return;
    try { decide(await fetchRemote()); } catch (_) {}
  }
  function whatsNew() {
    const seen = Number(cache.get("seen-build") || 0);
    cache.set("seen-build", String(Platform.build));
    if (!seen) return;                                   /* first ever launch: nothing to announce */
    if (seen < Platform.build && NOTES[Platform.build]) setTimeout(() => openList("What's new", NOTES[Platform.build].map(t => ({ label: t })), ""), 1800);
  }
  function wire() {
    const x = el("updateClose"); if (x) x.addEventListener("click", () => { dismissedBuild = remote ? remote.build : 0; hideBanner(); });
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
    window.addEventListener("updatepending", () => banner("An update is ready. It installs when you pause.", "Restart now", reloadNow));
    setTimeout(check, 4000); setInterval(check, 6 * 3600 * 1000);
    document.addEventListener("appready", whatsNew, { once: true });
  }
  /* exposed for tests and for the About page */
  root.Updates = { check, decide, forced, NOTES };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})(typeof window !== "undefined" ? window : globalThis);

/* Load the easier-navigation add-on (no index.html edit needed). */
if (typeof document !== "undefined" && document.head) {
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "./ui-nav.css";
  const js = document.createElement("script"); js.src = "./ui-nav.js";
  document.head.append(css, js);
}
