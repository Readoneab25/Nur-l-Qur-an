"use strict";
/* Platform bridge.
   Everything the browser restricts (exact alarms, reliable location, background audio, store links)
   goes through here. In the browser we use the best web equivalent. When the app is wrapped with
   Capacitor, the same calls use native plugins, so no feature code has to change. */
(function (root) {
  const cap = root.Capacitor;
  const native = !!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform());
  const plugin = n => (cap && cap.Plugins && cap.Plugins[n]) || null;
  const CONFIG = {
    version: "1.0.0",
    build: 19,
    storeUrls: { android: "", ios: "" },   /* fill in after the first store release */
    adhanSound: "adhan"                    /* raw resource name for native notifications */
  };

  /* ----- location ----- */
  async function getLocation() {
    const geo = plugin("Geolocation");
    if (native && geo) {
      try {
        const perm = await geo.requestPermissions({ permissions: ["location", "coarseLocation"] });
        if (perm.location === "denied" && perm.coarseLocation === "denied") throw Object.assign(new Error("Location permission denied"), { code: 1 });
        const get = (hi, ms) => geo.getCurrentPosition({ enableHighAccuracy: hi, timeout: ms, maximumAge: 600000 });
        let p;
        try { p = await get(false, 12000); } catch (e1) { p = await get(true, 20000); }
        return { latitude: p.coords.latitude, longitude: p.coords.longitude };
      } catch (e) {
        const m = String((e && e.message) || e || "");
        e = e instanceof Error ? e : new Error(m);
        if (!e.code) e.code = /denied/i.test(m) ? 1 : /disabled|not enabled|services/i.test(m) ? 3 : 2;
        throw e;
      }
    }
    return new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(Object.assign(new Error("Location isn't available on this device."), { code: 2 }));
      navigator.geolocation.getCurrentPosition(p => res({ latitude: p.coords.latitude, longitude: p.coords.longitude }), e => rej(Object.assign(new Error(e.message || "location"), { code: e.code || 2 })), { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600000 });
    });
  }
  /* Approximate position from the network, no permission needed (city-level accuracy). */
  async function approximateLocation() {
    const tries = [
      async () => { const j = await (await fetch("https://get.geojs.io/v1/ip/geo.json")).json(); return { latitude: Number(j.latitude), longitude: Number(j.longitude), label: [j.city, j.country].filter(Boolean).join(", ") }; },
      async () => { const j = await (await fetch("https://ipwho.is/")).json(); if (!j.success) throw Error("lookup failed"); return { latitude: Number(j.latitude), longitude: Number(j.longitude), label: [j.city, j.country].filter(Boolean).join(", ") }; }
    ];
    for (const t of tries) { try { const r = await t(); if (isFinite(r.latitude) && isFinite(r.longitude)) return r; } catch (_) {} }
    throw new Error("Couldn't work out an approximate location. Check your connection.");
  }
  async function locationState() {
    try {
      if (native && plugin("Geolocation")) { const p = await plugin("Geolocation").checkPermissions(); return (p.location === "denied" && p.coarseLocation === "denied") ? "denied" : (p.location === "granted" || p.coarseLocation === "granted") ? "granted" : "prompt"; }
      if (navigator.permissions) return (await navigator.permissions.query({ name: "geolocation" })).state;
    } catch (_) {}
    return "unknown";
  }

  /* ----- prayer alarms: real on native, a no-op on the web (calendar export is the web fallback) ----- */
  async function schedulePrayerAlarms(items) {
    const ln = plugin("LocalNotifications");
    if (!native || !ln) return false;
    try {
      await ln.requestPermissions();
      /* Android 8+: the adhan sound lives on a notification channel, so create it first. */
      try { await ln.createChannel({ id: "adhan", name: "Prayer times (adhan)", description: "Call to prayer at each prayer time", importance: 5, visibility: 1, sound: CONFIG.adhanSound + ".mp3", vibration: true }); } catch (_) {}
      /* Android 12+: exact alarms need the user's OK, otherwise prayer times can be late. Ask once. */
      try {
        if (ln.checkExactNotificationSetting) {
          const s = await ln.checkExactNotificationSetting();
          let asked = false; try { asked = !!localStorage.getItem("nur-exact-asked"); } catch (_) {}
          if (s && s.exact_alarm && s.exact_alarm !== "granted" && !asked) {
            try { localStorage.setItem("nur-exact-asked", "1"); } catch (_) {}
            const go = () => { try { ln.changeExactNotificationSetting(); } catch (_) {} };
            if (window.confirmAction) confirmAction("Allow exact prayer alarms", "So the adhan sounds right on time, allow Alarms & reminders for this app on the next screen.", "Open settings", go); else go();
          }
        }
      } catch (_) {}
      const pending = await ln.getPending(); if (pending.notifications && pending.notifications.length) await ln.cancel({ notifications: pending.notifications });
      await ln.schedule({ notifications: items.map(i => ({ id: i.id, title: i.title, body: i.body, schedule: { at: i.at, allowWhileIdle: true }, sound: CONFIG.adhanSound + ".mp3", channelId: "adhan" })) });
      return true;
    } catch (_) { return false; }
  }
  async function cancelPrayerAlarms() {
    const ln = plugin("LocalNotifications");
    if (!native || !ln) return;
    try { const p = await ln.getPending(); if (p.notifications && p.notifications.length) await ln.cancel({ notifications: p.notifications }); } catch (_) {}
  }

  /* ----- real-app look: hide everything that only makes sense in a browser ----- */
  async function settingsCall(name) { const f = plugin("NurFocus"); try { if (f && f[name]) await f[name](); } catch (_) {} }
  function nativeUi() {
    if (!native) return;
    document.documentElement.classList.add("native-app");
    ["appInstallBtn", "installTip", "engineMode", "localToggle"].forEach(id => { const n = document.getElementById(id); const r = n && (n.closest(".row") || n.closest(".card") || n); if (r) r.hidden = true; });
    const sheet = document.getElementById("locSheet");
    if (sheet) {
      const rows = sheet.querySelectorAll(".group .row");
      const txt = [["1. Open the app's settings", "Tap the button below, then Permissions, then Location"], ["2. Choose Allow while using the app", "\"Precise\" gives the best prayer times and Qibla"], ["3. Check Android Location is on", "Swipe down from the top and make sure Location is switched on"]];
      rows.forEach((r, i) => { if (txt[i]) { const s = r.querySelector("span"); if (s) s.innerHTML = txt[i][0] + "<small>" + txt[i][1] + "</small>"; } });
      const retry = document.getElementById("locRetry");
      if (retry && !document.getElementById("locAppSettings")) {
        const b = document.createElement("button"); b.className = "secondary-btn"; b.id = "locAppSettings"; b.type = "button"; b.style.cssText = "width:100%;margin-top:10px"; b.textContent = "Open app settings";
        b.addEventListener("click", () => settingsCall("openAppSettings"));
        retry.after(b);
        const b2 = b.cloneNode(true); b2.id = "locSvcSettings"; b2.textContent = "Open location settings"; b2.addEventListener("click", () => settingsCall("openLocationSettings")); b.after(b2);
      }
    }
    /* storage: ask Android not to clear the app's saved recitations when space is low */
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {}
  }
  if (native) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", nativeUi); else nativeUi(); }

  /* ----- Hifz focus: silence the phone while you recite -----
     Web: a page cannot mute the phone, so we only quiet our own audio (done by the caller).
     Native: uses the "NurFocus" plugin (see docs/NATIVE.md) to request audio focus and, with the
     user's permission, Do Not Disturb, and restores everything when Hifz stops. */
  let focusOn = false;
  async function focusMode(on) {
    if (on === focusOn) return focusOn;
    focusOn = !!on;
    const p = plugin("NurFocus");
    if (native && p) { try {
        const r = await (on ? p.enter({ dnd: true, audioFocus: true, keepScreenOn: true }) : p.exit());
        if (on && r && r.dnd === false) {
          let asked = false; try { asked = !!localStorage.getItem("nur-dnd-asked"); } catch (_) {}
          if (!asked) { try { localStorage.setItem("nur-dnd-asked", "1"); } catch (_) {}
            if (window.confirmAction) confirmAction("Silence interruptions while you recite?", "Allow Do Not Disturb access so calls and messages do not break your Hifz. You can turn it off any time.", "Open settings", () => { try { p.openDndSettings(); } catch (_) {} }); }
        }
        return true;
      } catch (_) { return false; } }
    return false;
  }

  /* ----- small device helpers ----- */
  function haptic(kind) {
    const h = plugin("Haptics");
    if (native && h) { try { h.impact({ style: kind === "heavy" ? "HEAVY" : "LIGHT" }); return; } catch (_) {} }
    if (navigator.vibrate) { try { navigator.vibrate(kind === "heavy" ? 40 : 8); } catch (_) {} }
  }
  async function share(data) {
    const s = plugin("Share");
    if (native && s) { try { await s.share(data); return true; } catch (_) { return false; } }
    if (navigator.share) { try { await navigator.share(data); return true; } catch (_) { return false; } }
    return false;
  }
  function openExternal(url) {
    const b = plugin("Browser");
    if (native && b) { try { b.open({ url }); return; } catch (_) {} }
    root.open(url, "_blank", "noopener");
  }
  function openStore() {
    const url = native && cap.getPlatform() === "ios" ? CONFIG.storeUrls.ios : CONFIG.storeUrls.android;
    if (url) { openExternal(url); return true; }
    return false;
  }

  root.Platform = Object.assign({ isNative: native, platform: native ? cap.getPlatform() : "web", getLocation, approximateLocation, locationState, schedulePrayerAlarms, cancelPrayerAlarms, focusMode, haptic, share, openExternal, openStore }, CONFIG);
})(typeof window !== "undefined" ? window : globalThis);
