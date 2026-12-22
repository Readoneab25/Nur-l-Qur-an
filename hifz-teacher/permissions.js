"use strict";
/* Permissions centre (real app only): shows everything the app needs from Android, what is missing, and takes
   you straight to the right screen to fix it. Also runs a one-time guided setup on first launch. */
(function (root) {
  const P = root.Platform;
  if (!(P && P.isNative)) return;
  const $ = id => document.getElementById(id);
  const ITEMS = [
    { id: "location", title: "Location", why: "Prayer times and Qibla", ok: s => s.location, runtime: "location", settings: "app" },
    { id: "microphone", title: "Microphone and speech", why: "Hifz recitation tracking", ok: s => s.microphone, runtime: "microphone", settings: "app" },
    { id: "notifications", title: "Notifications", why: "Adhan alert and playback controls", ok: s => s.notifications, runtime: "notifications", settings: "notifications" },
    { id: "exactAlarm", title: "Alarms and reminders", why: "So the adhan sounds exactly on time", ok: s => s.exactAlarm, settings: "exactAlarm" },
    { id: "fullScreen", title: "Show over lock screen", why: "Adhan screen when the phone is locked", ok: s => s.fullScreen, settings: "fullScreen" },
    { id: "dnd", title: "Do Not Disturb access", why: "Silence calls and alerts while you recite", ok: s => s.dnd, settings: "dnd" },
    { id: "battery", title: "Unrestricted battery use", why: "So Android never blocks the adhan in the background", ok: s => s.battery, settings: "battery" }
  ];
  let status = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function refresh() {
    status = await P.permissionStatus();
    render();
    return status;
  }
  function render() {
    const list = $("permList"), sum = $("permSummary"); if (!list) return;
    list.replaceChildren();
    let missing = 0;
    ITEMS.forEach(it => {
      const good = !!it.ok(status); if (!good) missing++;
      const b = document.createElement("button"); b.type = "button"; b.className = "row perm-item";
      const span = document.createElement("span"); span.textContent = it.title;
      const small = document.createElement("small"); small.textContent = it.why; span.append(small);
      const st = document.createElement("em"); st.className = "perm-state " + (good ? "ok" : "warn"); st.textContent = good ? "Allowed" : "Allow";
      b.append(span, st);
      b.addEventListener("click", () => fix(it));
      list.append(b);
    });
    if (sum) sum.textContent = missing ? missing + " need" + (missing === 1 ? "s" : "") + " your attention" : "Everything is allowed";
  }
  /* ask Android; if it will not ask again, open the matching settings screen */
  async function fix(it) {
    if (it.runtime) { await P.requestPermission(it.runtime); await sleep(700); await refresh(); if (it.ok(status)) return; }
    await P.openSetting(it.settings);
  }
  async function waitForChange(it) {
    const start = Date.now();
    while (Date.now() - start < 30000) { await sleep(1200); await refresh(); if (it.ok(status)) return true; }
    return false;
  }
  async function allowAll() {
    await refresh();
    for (const it of ITEMS) {
      if (it.ok(status)) continue;
      await fix(it);
      if (!it.ok(status)) await waitForChange(it);
    }
    await refresh();
  }
  function init() {
    const g = $("permGroup"); if (!g) return;
    g.hidden = false;
    $("permAll").addEventListener("click", allowAll);
    $("permTest").addEventListener("click", () => { const d = new Date(); P.testAdhan("Asr", String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"), "Test of the adhan alarm"); });
    P.onResume(refresh);
    refresh().then(() => {
      let done = false; try { done = !!localStorage.getItem("nur-setup-done"); } catch (_) {}
      const missing = ITEMS.some(it => !it.ok(status));
      if (!done && missing) {
        try { localStorage.setItem("nur-setup-done", "1"); } catch (_) {}
        setTimeout(() => {
          if (root.confirmAction) root.confirmAction("Let's finish setting up", "To ring the adhan on time, find your location and silence your phone while you recite, the app needs a few permissions. Tap Continue and allow each one.", "Continue", allowAll);
        }, 1800);
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  /* ---- light visuals: less memory, fewer "page stopped" restarts on phones with little RAM ---- */
  const LIGHT = "nur-light";
  const lightWanted = () => {
    let v = null; try { v = localStorage.getItem(LIGHT); } catch (_) {}
    if (v === "1") return true; if (v === "0") return false;
    return /(?:^|; )nur_light=1/.test(document.cookie) || !!(navigator.deviceMemory && navigator.deviceMemory <= 4);
  };
  const applyLight = () => document.documentElement.classList.toggle("light-gfx", lightWanted());
  applyLight();
  function lightRow() {
    const anchor = $("permGroup"); if (!anchor || $("lightGroup")) return;
    const g = document.createElement("div"); g.className = "group"; g.id = "lightGroup";
    g.innerHTML = '<label class="row switch"><span>Light visuals<small>Uses much less memory, so the phone is less likely to close the app. Colours stay the same.</small></span><input id="lightToggle" type="checkbox"></label>';
    anchor.before(g);
    const t = $("lightToggle"); t.checked = lightWanted();
    t.addEventListener("change", () => { try { localStorage.setItem(LIGHT, t.checked ? "1" : "0"); } catch (_) {} applyLight(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lightRow); else lightRow();

  /* the offline Quran engine loads itself here so no other page file has to change */
  try { const s = document.createElement("script"); s.src = "./native-quran-engine.js?v=1"; s.defer = true; document.head.appendChild(s); } catch (_) {}
  root.NurPermissions = { refresh, allowAll };
})(typeof window !== "undefined" ? window : globalThis);
