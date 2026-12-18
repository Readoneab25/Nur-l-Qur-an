"use strict";
/* Prayer times, adhan (call to prayer) and Qibla.
   Times come from the AlAdhan API, are cached by month and keep working offline.
   Honest limit: a web app can only sound the adhan while it is open or playing audio.
   (The calendar export gives a phone-level reminder; a native build will do real alarms.) */
(function () {
  const KAABA = { lat: 21.422487, lon: 39.826206 };
  const METHODS = [[3, "Muslim World League"], [2, "ISNA (North America)"], [5, "Egyptian General Authority"], [4, "Umm al-Qura (Makkah)"], [1, "Karachi"], [8, "Gulf Region"], [9, "Kuwait"], [10, "Qatar"], [11, "Singapore"], [13, "Diyanet (Turkey)"], [7, "Tehran"], [0, "Shia Ithna-Ashari"], [12, "France (UOIF)"], [14, "Russia"], [15, "Moonsighting Committee"]];
  const CDN = "https://cdn.aladhan.com/audio/adhans/";
  const ADHANS = [
    ["a9", "Mishary Alafasy", CDN + "a9.mp3"],
    ["a7", "Mishary Alafasy · second recording", CDN + "a7.mp3"],
    ["a4", "Mishary Alafasy · Dubai One TV", CDN + "a4.mp3"],
    ["a11", "Mansour Al-Zahrani", CDN + "a11-mansour-al-zahrani.mp3"],
    ["a1", "Ahmad Al-Nafees", CDN + "a1.mp3"],
    ["a2", "Hafiz Mustafa Özcan (Turkey)", CDN + "a2.mp3"],
    ["mk", "Mishary Alafasy · Kuwait", "https://archive.org/download/AdhanMisharyRashid/Adhan%20Mishary%20Rashid.mp3"]
  ];
  const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], ALL = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const defaults = { lat: null, lon: null, label: "", method: "auto", school: 0, voice: "a9", master: true, adhan: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true }, hijri: 0 };
  let S = Object.assign({}, defaults, safeJson(cache.get("prayer-settings"), {}));
  S.adhan = Object.assign({}, defaults.adhan, S.adhan || {});
  let P = null, refreshing = false, firedKey = "", adhanEl = null;

  function safeJson(s, fb) { try { return s ? JSON.parse(s) : fb; } catch (_) { return fb; } }
  const el = id => document.getElementById(id);
  const put = (id, t) => { const n = el(id); if (n) n.textContent = t == null ? "" : String(t); };
  const save = () => cache.set("prayer-settings", JSON.stringify(S));
  const pad = n => String(n).padStart(2, "0");
  const hhmm = d => pad(d.getHours()) + ":" + pad(d.getMinutes());
  const status = t => put("prayerStatus", t);

  function guessMethod(lat, lon, tz) {
    const map = { "Asia/Riyadh": 4, "Asia/Dubai": 8, "Asia/Kuwait": 9, "Asia/Qatar": 10, "Asia/Bahrain": 8, "Asia/Muscat": 8, "Africa/Cairo": 5, "Asia/Karachi": 1, "Asia/Kolkata": 1, "Asia/Calcutta": 1, "Asia/Dhaka": 1, "Asia/Kabul": 1, "Asia/Tehran": 7, "Europe/Istanbul": 13, "Asia/Singapore": 11, "Asia/Kuala_Lumpur": 11, "Asia/Jakarta": 11, "Europe/Paris": 12, "Europe/Moscow": 14 };
    tz = String(tz || "");
    if (map[tz] !== undefined) return map[tz];
    if (/^America\//.test(tz)) return 2;
    if (lat > 12 && lat < 33 && lon > 34 && lon < 60) return 4;
    return 3;
  }
  const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (_) { return ""; } };
  const methodId = () => S.method === "auto" ? guessMethod(S.lat, S.lon, tzName()) : Number(S.method);

  /* ---------- location ---------- */
  async function reverseLabel(lat, lon) {
    try {
      const r = await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=" + lat + "&lon=" + lon);
      const j = await r.json(), a = j.address || {};
      const place = a.city || a.town || a.village || a.county || a.state || "";
      return [place, a.country].filter(Boolean).join(", ");
    } catch (_) { return ""; }
  }
  async function useMyLocation() {
    status("Finding your location…");
    try {
      if (!Platform.isNative) { const st = await Platform.locationState(); if (st === "denied") { status(""); showLocationHelp(); return; } }
      const c = await Platform.getLocation();
      S.lat = c.latitude; S.lon = c.longitude; S.approx = false; S.label = (await reverseLabel(c.latitude, c.longitude)) || "Your location";
      save(); status(""); await refresh(true);
    } catch (e) {
      status("");
      if (e && e.code === 1) { showLocationHelp(""); return; }
      const why = e && e.code === 3 ? "Location is switched off on this phone. Turn it on, then try again." : "Couldn't get a GPS fix" + (e && e.message ? " (" + String(e.message).slice(0, 80) + ")" : "") + ".";
      if (Platform.isNative && S.lat == null) { status(why + " Using your approximate location for now."); await useApprox(true); return; }
      showLocationHelp(why + " You can use an approximate location instead.");
    }
  }
  async function useApprox(quiet) {
    closeLocSheet(); if (!quiet) status("Finding your approximate location…");
    try {
      const c = await Platform.approximateLocation();
      S.lat = c.latitude; S.lon = c.longitude; S.label = (c.label || "Approximate location") + " (approximate)"; S.approx = true;
      save(); status("Approximate location set from your network. Use GPS for exact times."); await refresh(true);
    } catch (e) { status(e.message); }
  }
  function showLocationHelp(note) { put("locNote", note || ""); const s = el("locSheet"); if (s && s.hidden) openSheet(s); }
  function closeLocSheet() { const s = el("locSheet"); if (s && !s.hidden) closeSheet(s); }
  async function useCity(text) {
    const parts = String(text || "").split(",").map(s => s.trim()).filter(Boolean);
    if (parts.length < 2) { status("Please enter city and country, for example: Lagos, Nigeria"); return; }
    if (!navigator.onLine) { status("Connect to the internet to look up a city."); return; }
    const now = new Date();
    try {
      const url = "https://api.aladhan.com/v1/calendarByCity/" + now.getFullYear() + "/" + (now.getMonth() + 1) + "?city=" + encodeURIComponent(parts[0]) + "&country=" + encodeURIComponent(parts.slice(1).join(", ")) + "&method=" + (S.method === "auto" ? 3 : S.method);
      const j = await (await fetch(url)).json();
      if (j.code !== 200 || !j.data || !j.data[0]) throw Error("not found");
      S.lat = Number(j.data[0].meta.latitude); S.lon = Number(j.data[0].meta.longitude); S.label = parts[0] + ", " + parts.slice(1).join(", ");
      save(); status(""); await refresh(true);
    } catch (_) { status("Couldn't find that city. Check the spelling and try again."); }
  }

  /* ---------- times ---------- */
  const mkKey = (y, m) => ["pt", (+S.lat).toFixed(2), (+S.lon).toFixed(2), methodId(), S.school, y + "-" + m].join("|");
  let usedLocal = false;
  async function getMonth(y, m) {
    const key = mkKey(y, m), hit = safeJson(cache.get(key), null);
    if (hit) return hit;
    if (navigator.onLine) {
      try {
        const url = "https://api.aladhan.com/v1/calendar/" + y + "/" + m + "?latitude=" + S.lat + "&longitude=" + S.lon + "&method=" + methodId() + "&school=" + S.school;
        const j = await (await fetch(url)).json();
        if (j.code !== 200 || !Array.isArray(j.data)) throw Error("bad data");
        const days = j.data.map(d => ({ d: Number(d.date.gregorian.day), h: { d: d.date.hijri.day, m: d.date.hijri.month.en, y: d.date.hijri.year }, t: Object.fromEntries(ALL.map(n => [n, String(d.timings[n]).slice(0, 5)])) }));
        cache.set(key, JSON.stringify(days));
        return days;
      } catch (_) { /* fall through to the on-device calculation */ }
    }
    /* Offline or the service is unreachable: calculate on the phone. Not saved, so real data replaces it next time. */
    try { if (window.PTCalc) { usedLocal = true; return PTCalc.month(y, m, S.lat, S.lon, methodId(), S.school); } } catch (_) {}
    return null;
  }
  async function dayTimes(date) {
    const days = await getMonth(date.getFullYear(), date.getMonth() + 1);
    const e = days && days.find(x => x.d === date.getDate());
    if (!e) return null;
    const t = {};
    ALL.forEach(n => { const [h, m] = e.t[n].split(":").map(Number); const d = new Date(date); d.setHours(h, m, 0, 0); t[n] = d; });
    return { t, hijri: e.h };
  }
  async function compute() {
    if (S.lat == null) return null;
    const now = new Date(), today = await dayTimes(now);
    if (!today) return null;
    let next = PRAYERS.map(n => ({ name: n, time: today.t[n] })).find(x => x.time > now) || null;
    if (!next) { const tm = new Date(now); tm.setDate(tm.getDate() + 1); const tom = await dayTimes(tm); if (tom) next = { name: "Fajr", time: tom.t.Fajr, tomorrow: true }; }
    return { today, next };
  }
  async function refresh(force) {
    if (refreshing) return; refreshing = true;
    try { usedLocal = false; P = await compute(); if (!P && S.lat != null) status(navigator.onLine ? "Couldn't load prayer times. Try again shortly." : "You're offline and these times aren't saved yet. Connect once to download them."); else if (P) status(usedLocal ? "Times calculated on this phone. They update when the online service is reachable." : ""); }
    finally { refreshing = false; }
    render(); scheduleNative();
    if (S.lat != null && navigator.onLine) { const n = new Date(); getMonth(n.getFullYear(), n.getMonth() + 2 > 12 ? 1 : n.getMonth() + 2).catch(() => {}); }
  }
  /* Real app only: hand the next 7 days of prayers to the phone's alarm system. */
  async function scheduleNative() {
    if (!Platform.isNative || S.lat == null) return;
    if (!S.master) { Platform.cancelPrayerAlarms(); return; }
    const items = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setDate(d.getDate() + i);
      const dt = await dayTimes(d); if (!dt) continue;
      for (const n of PRAYERS) { const t = dt.t[n]; if (t > new Date() && S.adhan[n]) items.push({ id: Number(String(t.getTime()).slice(-9)), title: n + " prayer", body: "It is time for " + n + (S.label ? " in " + S.label : "") + ".", at: t, name: n, time: hhmm(t), label: S.label || "", sound: true }); }
    }
    syncNativeVoice();
    Platform.schedulePrayerAlarms(items);
  }
  function hijriText(date) {
    const adj = Number(S.hijri) || 0;
    if (!adj && P && P.today && P.today.hijri) { const h = P.today.hijri; return h.d + " " + h.m + " " + h.y + " AH"; }
    try { const d = new Date(date); d.setDate(d.getDate() + adj); return new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(d).replace(" AH", "") + " AH"; } catch (_) { return ""; }
  }
  const countdown = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return pad(Math.floor(s / 3600)) + ":" + pad(Math.floor(s % 3600 / 60)) + ":" + pad(s % 60); };

  /* ---------- rendering ---------- */
  function render() {
    const now = new Date();
    put("prayerDate", now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) + " · " + hijriText(now));
    put("prayerLoc", S.label ? S.label : "Prayer times");
    put("homeHijri", hijriText(now));
    const list = el("prayerList");
    if (list) {
      list.replaceChildren();
      if (!P) { const r = document.createElement("div"); r.className = "row"; r.innerHTML = "<span>Set your location to see today's prayer times<small>Times update by themselves each day and follow your region.</small></span>"; list.append(r); }
      else ALL.forEach(n => {
        const row = document.createElement("div"); row.className = "row" + (P.next && P.next.name === n && !P.next.tomorrow ? " is-next" : "");
        const lead = document.createElement("span"), b = document.createElement("b"), sm = document.createElement("small");
        b.textContent = n; sm.textContent = hhmm(P.today.t[n]); sm.className = "pt-time"; lead.append(b, sm); row.append(lead);
        if (n !== "Sunrise") {
          const lab = document.createElement("label"); lab.className = "switch-inline";
          const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!S.adhan[n]; cb.setAttribute("aria-label", "Adhan for " + n);
          cb.addEventListener("change", () => { S.adhan[n] = cb.checked; save(); scheduleNative(); });
          lab.append(cb); row.classList.add("switch"); row.append(lab);
        }
        list.append(row);
      });
    }
    const nx = P && P.next;
    put("prNextName", nx ? nx.name + (nx.tomorrow ? " · tomorrow" : "") : "—");
    put("prNextTime", nx ? hhmm(nx.time) : "");
    put("homeNextName", nx ? nx.name : "Set your location");
    put("homeNextTime", nx ? hhmm(nx.time) + (S.label ? " · " + S.label : "") : "Tap to get prayer times");
    tickText();
    const syncSel = (id, opts, val) => { const s = el(id); if (!s) return; if (s.options.length !== opts.length) s.replaceChildren(...opts.map(([v, l]) => { const o = document.createElement("option"); o.value = v; o.textContent = l; return o; })); s.value = String(val); };
    syncSel("prMethod", [["auto", "Automatic for my region"]].concat(METHODS.map(([v, l]) => [String(v), l])), S.method);
    syncSel("prSchool", [["0", "Standard (Shafi, Maliki, Hanbali)"], ["1", "Hanafi"]], S.school);
    syncSel("prVoice", ADHANS.map(a => [a[0], a[1]]), S.voice);
    syncSel("prHijri", [["-1", "Subtract a day"], ["0", "Exact"], ["1", "Add a day"]], S.hijri);
    const m = el("prMaster"); if (m) m.checked = !!S.master;
    renderQibla();
  }
  function tickText() {
    const nx = P && P.next;
    const t = nx ? countdown(nx.time - Date.now()) : "";
    put("prCountdown", t || "--:--:--"); put("homeCountdown", t);
  }

  /* ---------- adhan ---------- */
  async function adhanSrc() {
    const v = ADHANS.find(a => a[0] === S.voice) || ADHANS[0];
    try { const r = await caches.match(v[2], { cacheName: AUDIO_CACHE }); if (r) return URL.createObjectURL(await r.blob()); } catch (_) {}
    return v[2];
  }
  /* Real app: tell the phone which recording to play at prayer time (it downloads and keeps its own copy). */
  let sentVoice = "";
  function syncNativeVoice() {
    if (!Platform.isNative) return;
    const v = ADHANS.find(a => a[0] === S.voice) || ADHANS[0];
    if (sentVoice === v[2]) return;
    sentVoice = v[2];
    Platform.setAdhanUrl(v[2]).then(ok => { if (!ok) sentVoice = ""; });
  }
  const AR = { Fajr: "الفجر", Dhuhr: "الظهر", Asr: "العصر", Maghrib: "المغرب", Isha: "العشاء" };
  function fillAdhanCard(name, time) {
    const known = PRAYERS.includes(name);
    put("adhanEyebrow", known ? "It is time for prayer" : "Call to prayer");
    put("adhanAr", known ? AR[name] : "الأذان");
    put("adhanTitle", known ? name : (name || "Adhan"));
    put("adhanTime", time ? hhmm(time) : hhmm(new Date()));
    put("adhanPlace", S.label || "");
    put("adhanMsg", known ? (name === "Fajr" ? "Prayer is better than sleep. Rise, make wudu and pray Fajr." : name === "Maghrib" ? "The sun has set. Break your fast if fasting, then stand for Maghrib." : "Hayya 'alas-salah. Come to prayer, come to success.") : "Preview of your selected adhan voice.");
    let nx = "";
    if (P && P.next && known) { const i = PRAYERS.indexOf(name), t = P.today && P.today.t[PRAYERS[(i + 1) % 5]]; if (t && i < 4) nx = "Next: " + PRAYERS[i + 1] + " · " + hhmm(t); else nx = "Next: Fajr"; }
    put("adhanNext", nx); put("adhanHint", "");
    const pr = el("adhanPray"); if (pr) pr.hidden = !known;
    const lt = el("adhanLater"); if (lt) { lt.hidden = !known; lt.dataset.prayer = known ? name : ""; }
  }
  async function playAdhan(title, time) {
    stopAdhan();
    fillAdhanCard(title, time);
    const card = document.querySelector("#adhanSheet .adhan-card");
    adhanEl = new Audio(await adhanSrc());
    adhanEl.addEventListener("ended", () => { if (card) card.classList.remove("playing"); const b = el("adhanPlay"); if (b) b.textContent = "Play again"; });
    try { await adhanEl.play(); if (card) card.classList.add("playing"); const b = el("adhanPlay"); if (b) b.textContent = "Pause"; } catch (_) { put("adhanHint", "The phone blocked automatic sound. Tap Play adhan."); const b = el("adhanPlay"); if (b) b.textContent = "Play adhan"; }
    const s = el("adhanSheet"); if (s && s.hidden) openSheet(s);
  }
  function stopAdhan() { if (adhanEl) { try { adhanEl.pause(); } catch (_) {} adhanEl = null; } const c = document.querySelector("#adhanSheet .adhan-card"); if (c) c.classList.remove("playing"); }
  async function notify(title, body) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) return reg.showNotification(title, { body, icon: "./icon-192.png", badge: "./icon-192.png", tag: "prayer", renotify: true, vibrate: [200, 100, 200] });
      new Notification(title, { body, icon: "./icon-192.png" });
    } catch (_) {}
  }
  function openAdhanCard(name) { stopAdhan(); fillAdhanCard(name, P && P.next && P.next.name === name ? P.next.time : new Date()); const s = el("adhanSheet"); if (s && s.hidden) openSheet(s); }
  function onPrayerTime(name) {
    if (!S.master) return;
    notify(name + " prayer", "It is time for " + name + (S.label ? " in " + S.label : "") + ".");
    if (S.adhan[name]) playAdhan(name, P && P.next && P.next.name === name ? P.next.time : new Date());
    else openAdhanCard(name);
  }
  function tick() {
    if (!P || !P.next) return;
    const left = P.next.time - Date.now();
    if (left <= 0) {
      const key = P.next.name + P.next.time.getTime();
      if (firedKey !== key) { firedKey = key; if (left > -120000) onPrayerTime(P.next.name); }
      refresh(); return;
    }
    tickText();
  }
  async function cacheAudio(url) {
    const r = await fetch(url, { mode: "cors" });
    if (!r.ok) throw Error("HTTP " + r.status);
    const c = await caches.open(AUDIO_CACHE);
    await c.put(url, new Response(await r.blob(), { headers: { "Content-Type": "audio/mpeg" } }));
  }
  async function exportIcs() {
    if (S.lat == null) { status("Set your location first."); return; }
    const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nur-l-Qur'an//Prayer times//EN", "CALSCALE:GREGORIAN"], stamp = new Date();
    const f = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00";
    let count = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(); d.setDate(d.getDate() + i);
      const dt = await dayTimes(d); if (!dt) continue;
      for (const n of PRAYERS) {
        const t = dt.t[n]; if (t < stamp) continue;
        out.push("BEGIN:VEVENT", "UID:" + n + t.getTime() + "@nurquran", "DTSTAMP:" + stamp.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z", "DTSTART:" + f(t), "DTEND:" + f(new Date(t.getTime() + 10 * 60000)), "SUMMARY:" + n + " prayer", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + n + " prayer time", "TRIGGER:PT0S", "END:VALARM", "END:VEVENT"); count++;
      }
    }
    out.push("END:VCALENDAR");
    if (!count) { status("No upcoming times saved yet. Connect to the internet and try again."); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([out.join("\r\n")], { type: "text/calendar" })); a.download = "prayer-times.ics";
    document.body.append(a); a.click(); a.remove();
    status("Open the downloaded file to add " + count + " prayer alarms to your calendar.");
  }

  /* ---------- qibla ---------- */
  const rad = d => d * Math.PI / 180;
  function bearing(lat, lon) {
    const p1 = rad(lat), p2 = rad(KAABA.lat), dl = rad(KAABA.lon - lon);
    const y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  function distanceKm(lat, lon) {
    const dp = rad(KAABA.lat - lat), dl = rad(KAABA.lon - lon);
    const a = Math.sin(dp / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(dl / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  const cardinal = b => ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round(b / 22.5) % 16];
  let heading = null, compassOn = false, wasAligned = false;
  function onOrient(e) {
    let h = null;
    if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading;
    else if ((e.absolute || e.type === "deviceorientationabsolute") && typeof e.alpha === "number") h = (360 - e.alpha) % 360;
    if (h !== null) { heading = h; renderQibla(); }
  }
  function startCompass() { if (compassOn) return; compassOn = true; heading = null; setTimeout(() => { if (compassOn && heading == null) put("qiblaStatus", "No compass data yet. Hold the phone flat and away from metal. If asked, allow Motion sensors for this site."); }, 3500); window.addEventListener("deviceorientationabsolute", onOrient, true); window.addEventListener("deviceorientation", onOrient, true); }
  function stopCompass() { if (!compassOn) return; compassOn = false; window.removeEventListener("deviceorientationabsolute", onOrient, true); window.removeEventListener("deviceorientation", onOrient, true); }
  async function enableCompass() {
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== "granted") { put("qiblaStatus", "Compass permission was denied."); return; }
      }
      startCompass(); put("qiblaStatus", "Hold your phone flat and turn slowly.");
    } catch (_) { put("qiblaStatus", "This device has no compass sensor."); }
  }
  function renderQibla() {
    if (!el("compassRing")) return;
    if (S.lat == null) { put("qiblaInfo", "Set your location to find the Qibla."); put("qiblaDeg", "--°"); return; }
    const b = bearing(S.lat, S.lon);
    put("qiblaDeg", Math.round(b) + "° " + cardinal(b));
    put("qiblaInfo", (S.label ? S.label + " · " : "") + Math.round(distanceKm(S.lat, S.lon)).toLocaleString() + " km to the Kaaba");
    const ringRot = heading == null ? 0 : -heading, ptrRot = heading == null ? b : b - heading;
    el("compassRing").setAttribute("transform", "rotate(" + ringRot.toFixed(1) + " 100 100)");
    el("qiblaPointer").setAttribute("transform", "rotate(" + ptrRot.toFixed(1) + " 100 100)");
    if (heading != null) {
      const diff = Math.abs(((b - heading + 540) % 360) - 180), aligned = diff < 4;
      el("compass").classList.toggle("aligned", aligned);
      if (aligned && !wasAligned && navigator.vibrate) { try { navigator.vibrate(40); } catch (_) {} }
      wasAligned = aligned;
      put("qiblaStatus", aligned ? "You are facing the Qibla." : "Turn until the arrow points up.");
    }
  }

  /* ---------- wiring ---------- */
  function wire() {
    const on = (id, ev, fn) => { const n = el(id); if (n) n.addEventListener(ev, fn); };
    on("prLocate", "click", useMyLocation); on("qiblaLocate", "click", useMyLocation);
    on("locRetry", "click", () => { closeLocSheet(); setTimeout(useMyLocation, 450); });
    on("locApprox", "click", () => useApprox());
    on("locCity", "click", () => { closeLocSheet(); setTimeout(() => askText("Enter your city and country", "Lagos, Nigeria", useCity), 450); });
    on("prCity", "click", () => askText("Enter your city and country", "Lagos, Nigeria", useCity));
    on("qiblaEnable", "click", enableCompass);
    on("prMethod", "change", e => { S.method = e.target.value; save(); refresh(true); });
    on("prSchool", "change", e => { S.school = Number(e.target.value); save(); refresh(true); });
    on("prVoice", "change", e => { if (window.Premium && !Premium.allow("adhanVoice", e.target.value)) { e.target.value = S.voice; return; } S.voice = e.target.value; save(); syncNativeVoice(); });
    on("prHijri", "change", e => { S.hijri = Number(e.target.value); save(); render(); });
    on("prMaster", "change", e => { S.master = e.target.checked; save(); scheduleNative(); });
    on("prPreview", "click", () => playAdhan("Adhan preview"));
    on("prSaveAdhan", "click", async () => {
      const v = ADHANS.find(a => a[0] === S.voice) || ADHANS[0];
      if (!navigator.onLine) { status("Connect to the internet to save the adhan."); return; }
      try { await cacheAudio(v[2]); status("Saved. This adhan will now play offline."); } catch (_) { status("This adhan can't be saved offline from its server."); }
    });
    on("prNotify", "click", async () => {
      if (!("Notification" in window)) { status("Notifications aren't available on this device."); return; }
      const r = await Notification.requestPermission();
      status(r === "granted" ? "Notifications are on." : "Notifications are blocked. Allow them in Settings.");
    });
    on("prIcs", "click", exportIcs);
    on("adhanStop", "click", () => { stopAdhan(); const b = el("adhanPlay"); if (b) b.textContent = "Play adhan"; });
    on("adhanPray", "click", () => { stopAdhan(); const s = el("adhanSheet"); if (s) closeSheet(s); });
    on("adhanLater", "click", () => { const n = (el("adhanLater").dataset.prayer) || "prayer"; stopAdhan(); const s = el("adhanSheet"); if (s) closeSheet(s); setTimeout(() => { notify("Reminder: " + n, "Have you prayed " + n + "?"); }, 10 * 60 * 1000); });
    on("adhanPlay", "click", () => { if (adhanEl && !adhanEl.paused) { adhanEl.pause(); const b = el("adhanPlay"); if (b) b.textContent = "Resume"; const c = document.querySelector("#adhanSheet .adhan-card"); if (c) c.classList.remove("playing"); } else if (adhanEl) { adhanEl.play().catch(() => {}); const b = el("adhanPlay"); if (b) b.textContent = "Pause"; const c = document.querySelector("#adhanSheet .adhan-card"); if (c) c.classList.add("playing"); } else playAdhan(el("adhanTitle").textContent, new Date()); });
    on("homePrayer", "click", () => goPage("prayerPage"));
    document.addEventListener("pagechange", e => {
      if (e.detail === "qiblaPage") { startCompass(); renderQibla(); } else stopCompass();
      if (e.detail === "prayerPage" || e.detail === "homePage") refresh();
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
    setInterval(tick, 1000);
    refresh();
  }
  window.Prayer = { refresh, bearing, distanceKm, guessMethod, next: () => P && P.next, hasLocation: () => S.lat != null, state: () => P };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})();
