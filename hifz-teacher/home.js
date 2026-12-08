"use strict";
/* Home: your day at a glance and your history on this device. */
(function () {
  const el = id => document.getElementById(id);
  const put = (id, t) => { const n = el(id); if (n) n.textContent = t == null ? "" : String(t); };
  const json = (k, fb) => { try { const v = cache.get(k); return v ? JSON.parse(v) : fb; } catch (_) { return fb; } };
  const dayKey = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const surahName = n => { const s = (typeof surahs !== "undefined" && surahs.find(x => x.number === Number(n))); return s ? s.englishName : "Surah " + n; };
  let range = "today";

  function renderHeader() {
    const now = new Date(), h = now.getHours();
    put("homeDate", (h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening") + " · " + now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }));
  }
  function renderContinue() {
    const hl = json("hifz-last", null), ll = json("listen-last", null), rl = json("read-last", null);
    put("contHifzT", hl ? hl.name : "Start memorising"); put("contHifzS", hl ? hl.pct + "% of the Surah" : "Pick a Surah");
    put("contListenT", ll ? ll.name : "Start listening"); put("contListenS", ll ? ll.label + " · " + formatTime(ll.t || 0) : "Choose a reciter");
    put("contReadT", rl ? surahName(rl.n) : "Start reading"); put("contReadS", rl ? "Ayah " + ((rl.i || 0) + 1) : "Open the Qur'an");
  }
  function renderToday() {
    const list = Activity.range("today"), s = Activity.summary(list), done = json("prayer-done|" + dayKey(), []);
    const stats = [["Prayers", done.length + "/5"], ["Hifz", Activity.fmtSecs(s.hifzSecs)], ["Listening", Activity.fmtSecs(s.listenSecs)], ["Dhikr", s.dhikr]];
    const root = el("homeStats"); root.replaceChildren();
    stats.forEach(([k, v]) => { const d = document.createElement("div"); d.className = "stat"; d.innerHTML = "<b></b><small></small>"; d.firstChild.textContent = v; d.lastChild.textContent = k; root.append(d); });
    put("homeStreak", Activity.streak() + " day streak");
    const row = el("prayerTicks"); row.replaceChildren();
    PRAYERS.forEach(n => {
      const b = document.createElement("button"); b.type = "button"; b.className = "tick" + (done.includes(n) ? " on" : ""); b.textContent = n;
      b.setAttribute("aria-pressed", done.includes(n) ? "true" : "false");
      b.addEventListener("click", () => {
        const d = json("prayer-done|" + dayKey(), []), i = d.indexOf(n);
        if (i >= 0) d.splice(i, 1); else { d.push(n); Activity.log({ type: "prayer", name: n }); }
        cache.set("prayer-done|" + dayKey(), JSON.stringify(d)); renderToday();
      });
      row.append(b);
    });
  }
  async function renderAyah() {
    const d = new Date(), start = new Date(d.getFullYear(), 0, 0), doy = Math.floor((d - start) / 86400000);
    const n = (doy * 37 + d.getFullYear()) % 6236 + 1, key = "ayah|" + dayKey();
    let a = json(key, null);
    if (!a && navigator.onLine) {
      try {
        const j = await (await fetch("https://api.alquran.cloud/v1/ayah/" + n + "/editions/quran-uthmani,en.sahih")).json();
        if (j.code === 200) { a = { ar: j.data[0].text, en: j.data[1].text, ref: j.data[0].surah.englishName + " " + j.data[0].surah.number + ":" + j.data[0].numberInSurah }; cache.set(key, JSON.stringify(a)); }
      } catch (_) {}
    }
    if (!a) { const last = json("ayah-last", null); a = last; }
    if (a) { cache.set("ayah-last", JSON.stringify(a)); put("ayahAr", a.ar); put("ayahEn", a.en); put("ayahRef", a.ref); el("ayahCard").hidden = false; }
    else el("ayahCard").hidden = true;
  }
  function renderLibrary() {
    const favs = json("fav-reciters", []), root = el("homeFavs"); root.replaceChildren();
    if (!favs.length) { const p = document.createElement("p"); p.className = "subtle"; p.textContent = "Favorite a reciter on the Listen page and they appear here."; root.append(p); }
    favs.forEach(f => { const c = document.createElement("button"); c.type = "button"; c.className = "chip"; c.textContent = f.label; c.addEventListener("click", () => { chooseReciter(f.value, f.label); goPage("audioPage"); }); root.append(c); });
    const pls = json("playlists", []), pr = el("homePlaylists"); pr.replaceChildren();
    if (!pls.length) { const p = document.createElement("p"); p.className = "subtle"; p.textContent = "Make a playlist on the Listen page to queue Surahs."; pr.append(p); }
    pls.forEach(p => {
      const row = document.createElement("div"); row.className = "playlist-item";
      const t = document.createElement("span"); t.textContent = p.name + " · " + p.items.length;
      const box = document.createElement("span"); box.className = "item-actions";
      const play = document.createElement("button"); play.type = "button"; play.textContent = "▶\uFE0E"; play.setAttribute("aria-label", "Play " + p.name); play.addEventListener("click", () => playPlaylist(p.id));
      const more = document.createElement("button"); more.type = "button"; more.className = "ghost"; more.textContent = "⋯"; more.setAttribute("aria-label", "Open " + p.name); more.addEventListener("click", () => openPlaylist(p.id));
      box.append(play, more); row.append(t, box); pr.append(row);
    });
  }
  function entryText(e) {
    if (e.type === "hifz") return "Memorised " + (e.name || "") + (e.words ? " · " + e.words + " words" : "") + " · " + Activity.fmtSecs(e.secs);
    if (e.type === "listen") return "Listened to " + (e.name || "") + (e.label ? " · " + e.label : "") + " · " + Activity.fmtSecs(e.secs);
    if (e.type === "read") return "Read " + (e.name || "");
    if (e.type === "dhikr") return (e.name || "Dhikr") + " ×" + (e.count || 0);
    if (e.type === "prayer") return "Prayed " + (e.name || "");
    return e.type;
  }
  const sumText = s => [s.hifzSecs ? "Hifz " + Activity.fmtSecs(s.hifzSecs) : "", s.listenSecs ? "Listened " + Activity.fmtSecs(s.listenSecs) : "", s.reads ? s.reads + " read" : "", s.dhikr ? s.dhikr + " dhikr" : "", s.prayers ? s.prayers + " prayers" : ""].filter(Boolean).join(" · ") || "No activity";
  function renderActivity() {
    const root = el("activityList"); root.replaceChildren();
    const add = (head, sub) => { const r = document.createElement("div"); r.className = "act-row"; const a = document.createElement("b"); a.textContent = head; const b = document.createElement("small"); b.textContent = sub; r.append(a, b); root.append(r); };
    document.querySelectorAll("[data-range]").forEach(b => b.classList.toggle("selected", b.dataset.range === range));
    if (range === "today") {
      const list = Activity.range("today").slice().reverse();
      if (!list.length) { const p = document.createElement("p"); p.className = "subtle"; p.textContent = "Nothing yet today. Your recitation, listening, reading, dhikr and prayers will show here."; root.append(p); return; }
      list.forEach(e => add(new Date(e.t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }), entryText(e)));
    } else if (range === "week") {
      const groups = Activity.byDay(Activity.range("week"));
      if (!groups.length) { const p = document.createElement("p"); p.className = "subtle"; p.textContent = "No activity in the last 7 days."; root.append(p); return; }
      groups.forEach(g => add(new Date(g.t).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" }), sumText(g.sum)));
    } else {
      const groups = Activity.byMonth(Activity.load());
      if (!groups.length) { const p = document.createElement("p"); p.className = "subtle"; p.textContent = "Your monthly history will build up here."; root.append(p); return; }
      groups.forEach(g => add(new Date(g.t).toLocaleDateString(undefined, { month: "long", year: "numeric" }), sumText(g.sum)));
    }
  }
  function renderAll() { renderHeader(); renderContinue(); renderToday(); renderLibrary(); renderActivity(); }
  function wire() {
    const on = (id, fn) => { const n = el(id); if (n) n.addEventListener("click", fn); };
    on("contHifz", () => goPage("hifzPage"));
    on("contListen", () => { if (!resumeListen(true)) goPage("audioPage"); else goPage("audioPage"); });
    on("contRead", () => { if (!resumeRead()) goPage("readPage"); });
    on("homeNewPlaylist", () => newPlaylist());
    document.querySelectorAll("[data-range]").forEach(b => b.addEventListener("click", () => { if (b.dataset.range === "months" && window.Premium && !Premium.allow("history", "months")) return; range = b.dataset.range; renderActivity(); }));
    document.addEventListener("pagechange", e => { if (e.detail === "homePage") { renderAll(); renderAyah(); } });
    ["activity", "favschange", "playlistschange"].forEach(ev => document.addEventListener(ev, () => { if (currentPage === "homePage") renderAll(); }));
    document.addEventListener("appready", () => { renderAll(); renderAyah(); });
    renderAll(); renderAyah();
  }
  window.renderHome = renderAll;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})();
