"use strict";
/* Everything that makes the app feel like one product: favorites, playlists, resume,
   reading controls, settings, list/text sheets. Loaded after script.js. */
(function () {
  const el = id => document.getElementById(id);
  const json = (k, fb) => { try { const v = cache.get(k); return v ? JSON.parse(v) : fb; } catch (_) { return fb; } };
  const put = (k, v) => cache.set(k, JSON.stringify(v));
  const SUBPAGES = ["prayerPage", "qiblaPage", "azkarPage", "tasbihPage", "namesPage"];

  /* ---------- sheets: text input and simple lists ---------- */
  window.askText = function (title, placeholder, cb, initial) {
    const root = el("textSheet"), input = el("textInput");
    put0("textTitle", title); input.placeholder = placeholder || ""; input.value = initial || "";
    el("textOk").onclick = () => { const v = input.value.trim(); if (!v) return; closeSheet(root); setTimeout(() => cb(v), 350); };
    input.onkeydown = e => { if (e.key === "Enter") el("textOk").click(); };
    openSheet(root); setTimeout(() => input.focus(), 380);
  };
  /* ---------- confirmation before anything is deleted ---------- */
  window.confirmAction = function (title, message, okLabel, cb) {
    let root = el("confirmSheet");
    if (!root) {
      root = document.createElement("div"); root.className = "sheet-root"; root.id = "confirmSheet"; root.hidden = true;
      root.innerHTML = '<div class="sheet-backdrop" data-close></div><div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle"><div class="sheet-grab"></div><div class="about"><h2 id="confirmTitle" style="font-size:20px"></h2><p id="confirmMsg" class="subtle" style="margin:8px 0 16px"></p><button class="primary-btn danger-btn" id="confirmOk" type="button"></button><button class="secondary-btn" data-close type="button" style="width:100%;margin-top:10px">Cancel</button></div></div>';
      document.body.append(root);
      root.addEventListener("click", ev => { if (ev.target.closest("[data-close]")) closeSheet(root); });
    }
    put0("confirmTitle", title); put0("confirmMsg", message); put0("confirmOk", okLabel || "Delete");
    el("confirmOk").onclick = () => { closeSheet(root); setTimeout(cb, 300); };
    openSheet(root);
  };
  function put0(id, t) { const n = el(id); if (n) n.textContent = t; }
  /* items: [{label, sub, selected, onClick, trailing:{label,onClick}}] */
  window.openList = function (title, items, footer) {
    const root = el("pickerSheet"), list = el("pickerList"), search = el("pickerSearch");
    put0("pickerTitle", title); search.hidden = true; list.replaceChildren();
    if (!items.length) { const p = document.createElement("div"); p.className = "sheet-empty"; p.textContent = footer || "Nothing here yet."; list.append(p); }
    items.forEach(it => {
      const row = document.createElement("div"); row.className = "sheet-row";
      const b = document.createElement("button"); b.type = "button"; b.className = "sheet-item"; b.setAttribute("role", "option");
      b.setAttribute("aria-selected", it.selected ? "true" : "false");
      const t = document.createElement("span"); t.innerHTML = ""; t.append(document.createTextNode(it.label));
      if (it.sub) { const s = document.createElement("small"); s.textContent = it.sub; t.append(s); }
      b.append(t); b.insertAdjacentHTML("beforeend", CHECK_ICON);
      b.addEventListener("click", () => { closeSheet(root); if (it.onClick) setTimeout(() => it.onClick(), 350); });
      row.append(b);
      if (it.trailing) {
        const x = document.createElement("button"); x.type = "button"; x.className = "sheet-trail"; x.textContent = it.trailing.label;
        x.addEventListener("click", () => { it.trailing.onClick(); row.remove(); });
        row.append(x);
      }
      list.append(row);
    });
    openSheet(root);
  };

  /* ---------- reciters: only show Surahs the reciter has recorded ---------- */
  window.rebuildAudioSurahs = function () {
    const rv = $("audioReciter").value, sel = $("audioSurah"), cur = sel.value;
    const list = surahs.filter(s => reciterHas(rv, s.number));
    if (!list.length) return;
    sel.replaceChildren(...list.map(option));
    sel.value = list.some(s => String(s.number) === cur) ? cur : String(list[0].number);
    if (list.length < 114) safeText($("audioStatus"), list.length + " Surahs recorded by this reciter.");
  };

  /* ---------- favorites ---------- */
  const favs = () => json("fav-reciters", []);
  const reciterLabel = () => { const o = $("audioReciter").selectedOptions[0]; return o ? o.textContent.replace(/ \(\d+ Surahs\)$/, "") : ""; };
  function toggleFavorite() {
    const v = $("audioReciter").value, list = favs(), i = list.findIndex(x => x.value === v);
    if (i >= 0) list.splice(i, 1); else list.push({ value: v, label: reciterLabel() });
    put("fav-reciters", list); refreshFavs();
  }
  function refreshFavs() {
    const list = favs(), v = $("audioReciter").value, btn = el("favBtn");
    if (btn) { const on = list.some(x => x.value === v); btn.textContent = on ? "♥ Favorite" : "♡ Favorite"; btn.classList.toggle("on", on); }
    const root = el("favList");
    if (root) {
      root.replaceChildren();
      if (!list.length) { const p = document.createElement("p"); p.className = "subtle"; p.textContent = "Tap ♡ Favorite on a reciter you love."; root.append(p); }
      list.forEach(f => {
        const chip = document.createElement("button"); chip.type = "button"; chip.className = "chip"; chip.textContent = f.label;
        chip.addEventListener("click", () => chooseReciter(f.value, f.label));
        root.append(chip);
      });
    }
    document.dispatchEvent(new CustomEvent("favschange"));
  }
  document.addEventListener("reciterchange", () => { try { refreshFavs(); } catch (_) {} });
  window.chooseReciter = function (value, label) {
    const sel = $("audioReciter");
    if (![...sel.options].some(o => o.value === value)) { const o = document.createElement("option"); o.value = value; o.textContent = label; sel.append(o); }
    sel.value = value; cache.set("reciter", value);
    rebuildAudioSurahs(); sel.dispatchEvent(new Event("change", { bubbles: true }));
  };

  /* ---------- playlists + queue ---------- */
  const playlists = () => json("playlists", []);
  const savePl = l => { put("playlists", l); refreshPlaylists(); };
  const currentItem = () => audioSurah ? { surah: audioSurah.number, name: audioSurah.englishName, reciter: $("audioReciter").value, label: reciterLabel(), key: currentUrl } : null;
  let queue = null;
  function playItem(it) { $("audioSurah").value = String(it.surah); loadAudioSurah(it.surah, true, { reciter: it.reciter, label: it.label, key: it.key || audioUrl(it.surah, it.reciter) }); }
  window.playQueue = function (items, idx) { if (!items.length) return; queue = { items, index: idx || 0 }; playItem(items[queue.index]); goPage("audioPage"); };
  window.queueNext = function () { if (!queue) return false; if (queue.index >= queue.items.length - 1) { queue = null; return false; } queue.index++; playItem(queue.items[queue.index]); return true; };
  window.queuePrev = function () { if (!queue) return false; if (queue.index <= 0) return true; queue.index--; playItem(queue.items[queue.index]); return true; };
  /* Choosing a surah or reciter by hand leaves the playlist, so Next follows the reciter again. */
  window.leaveQueue = function () { queue = null; };
  window.playPlaylist = id => { const p = playlists().find(x => x.id === id); if (p) playQueue(p.items.slice(), 0); };
  function newPlaylist(then) {
    if (window.Premium && !Premium.allow("playlists", playlists().length)) return; askText("Name your playlist", "e.g. Morning Surahs", name => { const l = playlists(); const p = { id: "p" + Date.now(), name, items: [] }; l.push(p); savePl(l); if (then) then(p); }); }
  function addToPlaylist() {
    const item = currentItem();
    if (!item) { safeText($("audioStatus"), "Play or select a Surah first."); return; }
    const l = playlists();
    const items = l.map(p => ({ label: p.name, sub: p.items.length + " items", onClick: () => { const all = playlists(), t = all.find(x => x.id === p.id); t.items.push(item); savePl(all); safeText($("audioStatus"), "Added to " + p.name + "."); } }));
    items.push({ label: "＋ New playlist", onClick: () => newPlaylist(p => { const all = playlists(), t = all.find(x => x.id === p.id); t.items.push(item); savePl(all); safeText($("audioStatus"), "Added to " + p.name + "."); }) });
    openList("Add to playlist", items);
  }
  function openPlaylist(id) {
    const p = playlists().find(x => x.id === id); if (!p) return;
    const items = p.items.map((it, i) => ({ label: it.surah + ". " + it.name, sub: it.label, onClick: () => playQueue(p.items.slice(), i), trailing: { label: "✕", onClick: () => { const all = playlists(), t = all.find(x => x.id === id); t.items.splice(i, 1); savePl(all); } } }));
    if (p.items.length) items.unshift({ label: "▶ Play all", sub: p.items.length + " items", onClick: () => playQueue(p.items.slice(), 0) });
    items.push({ label: "Delete playlist", onClick: () => { const pl = playlists().find(x => x.id === id); confirmAction("Delete playlist?", "\u201C" + (pl ? pl.name : "This playlist") + "\u201D will be removed. Your Surahs are not deleted.", "Delete playlist", () => savePl(playlists().filter(x => x.id !== id))); } });
    openList(p.name, items, "This playlist is empty. Add Surahs from the Listen page.");
  }
  window.openPlaylist = openPlaylist;
  function refreshPlaylists() {
    const root = el("playlistList"); if (root) {
      root.replaceChildren(); const l = playlists();
      if (!l.length) { const p = document.createElement("p"); p.className = "subtle"; p.textContent = "Create a playlist to queue your favorite Surahs."; root.append(p); }
      l.forEach(p => {
        const row = document.createElement("div"); row.className = "playlist-item";
        const t = document.createElement("span"); t.textContent = p.name + " · " + p.items.length;
        const box = document.createElement("span"); box.className = "item-actions";
        const play = document.createElement("button"); play.type = "button"; play.textContent = "▶\uFE0E"; play.setAttribute("aria-label", "Play " + p.name); play.addEventListener("click", () => playPlaylist(p.id));
        const more = document.createElement("button"); more.type = "button"; more.className = "ghost"; more.textContent = "⋯"; more.setAttribute("aria-label", "Open " + p.name); more.addEventListener("click", () => openPlaylist(p.id));
        box.append(play, more); row.append(t, box); root.append(row);
      });
    }
    document.dispatchEvent(new CustomEvent("playlistschange"));
  }
  window.refreshFavs = refreshFavs; window.refreshPlaylists = refreshPlaylists; window.newPlaylist = newPlaylist;

  /* ---------- resume: remember where you stopped ---------- */
  function saveListen() {
    if (!audioSurah || !currentUrl || !(audioEl.currentTime > 3)) return;
    cache.set("listen-last", JSON.stringify({ n: audioSurah.number, name: audioSurah.englishName, ar: audioSurah.name, reciter: $("audioReciter").value, label: reciterLabel(), key: currentUrl, t: Math.floor(audioEl.currentTime), at: Date.now() }));
  }
  setInterval(saveListen, 5000);
  window.addEventListener("pagehide", saveListen);
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveListen(); });
  window.resumeListen = function (autoplay) {
    const l = json("listen-last", null); if (!l) return false;
    pendingSeek = l.t || 0;
    $("audioSurah").value = String(l.n);
    loadAudioSurah(l.n, !!autoplay, { reciter: l.reciter, label: l.label, key: l.key });
    return true;
  };

  /* reading position */
  let pendingRead = 0;
  function visibleAyah() {
    const e = document.elementFromPoint(window.innerWidth / 2, 150);
    const a = e && e.closest && e.closest(".reader-ayah");
    return a ? Number(a.dataset.i) : null;
  }
  let readTimer = 0;
  window.addEventListener("scroll", () => {
    if (currentPage !== "readPage") return;
    clearTimeout(readTimer);
    readTimer = setTimeout(() => {
      const i = visibleAyah(), n = Number($("readSurah").value);
      if (i !== null && n) { cache.set("read-last", JSON.stringify({ n, i })); updateReadDock(i); }
    }, 250);
  }, { passive: true });
  function applyReadRestore() {
    if (!pendingRead) return;
    const t = document.querySelector('.reader-ayah[data-i="' + pendingRead + '"]');
    pendingRead = 0; if (t) t.scrollIntoView({ block: "start" }), window.scrollBy(0, -140);
  }
  window.resumeRead = function () {
    const r = json("read-last", null); if (!r) return false;
    const go = () => { pendingRead = r.i || 0; goPage("readPage"); setTimeout(applyReadRestore, 450); };
    if (Number($("readSurah").value) !== r.n) { $("readSurah").value = String(r.n); openReaderSurah(r.n).then(go); } else go();
    return true;
  };

  /* ---------- reading controls (visible while you scroll the Quran) ---------- */
  function updateReadDock(i) {
    const t = el("readerTitle"), total = document.querySelectorAll(".reader-ayah").length;
    put0("rdSurah", t ? t.textContent : "");
    put0("rdPos", total ? "Ayah " + ((i == null ? 0 : i) + 1) + " of " + total : "");
  }
  function stepSurah(d) {
    const sel = $("readSurah"), n = Math.max(1, Math.min(114, Number(sel.value) + d));
    sel.value = String(n); sel.dispatchEvent(new Event("change", { bubbles: true })); window.scrollTo({ top: 0 });
  }
  function cycleSize(d) {
    const sel = $("textSize"), order = ["s", "m", "l", "xl"], i = Math.max(0, Math.min(3, order.indexOf(sel.value) + d));
    sel.value = order[i]; sel.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /* ---------- settings sheet ---------- */
  function applyTheme() {
    const v = $("themeMode").value, root = document.documentElement;
    if (v === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", v);
    const dark = v === "dark" || (v === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.removeAttribute("media"); m.setAttribute("content", dark ? "#0b0b0e" : "#d8d9de"); });
  }
  async function refreshStorage() {
    const list = json("offline-index", []), used = list.reduce((a, x) => a + (x.size || 0), 0);
    let extra = "";
    try {
      if (navigator.storage && navigator.storage.estimate) { const q = await navigator.storage.estimate(); if (q.quota) extra = " · " + formatSize(Math.max(0, q.quota - (q.usage || 0))) + " free for the app"; }
      if (!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) && navigator.storage && navigator.storage.persisted && !(await navigator.storage.persisted())) extra += " · browser may clear it when the phone is low on space";
    } catch (_) {}
    put0("storageInfo", (list.length ? list.length + " saved recitations · " + formatSize(used) : "No saved recitations") + extra);
  }

  function readSurahPlaying() { return !!(audioPlaying && audioSurah && audioSurah.number === Number($("readSurah").value)); }
  window.syncReadPlay = function () {
    const b = el("rdPlay"); if (!b) return;
    const p = readSurahPlaying();
    b.innerHTML = p ? ICON_PAUSE : ICON_PLAY; b.setAttribute("aria-label", p ? "Pause" : "Play this Surah");
  };

  /* ---------- wiring ---------- */
  function wire() {
    const on = (id, ev, fn) => { const n = el(id); if (n) n.addEventListener(ev, fn); };
    on("favBtn", "click", toggleFavorite); on("plBtn", "click", addToPlaylist); on("plNew", "click", () => newPlaylist());
    on("backBtn", "click", () => goPage("morePage"));
    on("rdPrev", "click", () => stepSurah(-1)); on("rdNext", "click", () => stepSurah(1));
    on("rdMinus", "click", () => cycleSize(-1)); on("rdPlus", "click", () => cycleSize(1));
    on("rdTrans", "click", () => { const c = $("translationToggle"); c.checked = !c.checked; c.dispatchEvent(new Event("change", { bubbles: true })); });
    on("rdTop", "click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    on("rdPlay", "click", () => {
      const n = Number($("readSurah").value);
      if (readSurahPlaying()) { audioEl.pause(); return; }
      if (audioSurah && audioSurah.number === n && currentUrl && audioEl.paused && audioEl.getAttribute("src")) { playLoadedAudio(); return; }
      $("audioSurah").value = String(n); loadAudioSurah(n, true);
    });
    $("readSurah").addEventListener("change", () => window.syncReadPlay());
    on("settingsBtn", "click", () => { refreshStorage(); openSheet(el("settingsSheet")); });
    on("themeMode", "change", () => { cache.set("opt-themeMode", $("themeMode").value); applyTheme(); });
    on("aboutFromSettings", "click", () => { closeSheet(el("settingsSheet")); setTimeout(() => openSheet(el("aboutSheet")), 380); });
    on("clearAudio", "click", () => {
      const n = (() => { try { return JSON.parse(cache.get("offline-index") || "[]").length; } catch (_) { return 0; } })();
      confirmAction("Delete all saved recitations?", n ? n + " saved recitation" + (n === 1 ? "" : "s") + " will be removed from this phone. You can download them again later." : "Nothing is saved right now.", "Delete all", async () => {
        try { await caches.delete(AUDIO_CACHE); } catch (_) {}
        cache.set("offline-index", "[]"); refreshStorage(); renderDownloads(); refreshSaveButton();
      });
    });
    document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => goPage(b.dataset.go)));
    document.getElementById("audioReciter").addEventListener("change", refreshFavs);
    const t = cache.get("opt-themeMode"); if (t && [...$("themeMode").options].some(o => o.value === t)) $("themeMode").value = t; applyTheme();
    document.addEventListener("pagechange", e => {
      const id = e.detail, sub = SUBPAGES.includes(id), b = el("backBtn");
      if (b) b.hidden = !sub;
      const np = el("netPill"); if (np && sub) np.hidden = true; else if (np) np.hidden = navigator.onLine;
      document.body.dataset.tab = sub ? "morePage" : id;
      document.querySelectorAll(".nav-btn").forEach(x => x.classList.toggle("active", x.dataset.page === (sub ? "morePage" : id)));
      if (id === "readPage") { updateReadDock(visibleAyah()); setTimeout(applyReadRestore, 120); }
    });
    refreshFavs(); refreshPlaylists(); window.syncReadPlay();
  }
  /* called once the Surah list is ready */
  window.afterInit = function () {
    const l = json("listen-last", null);
    if (l) {
      /* Show where you stopped, but never start playing by itself. */
      ensureReciterOption(l); $("audioReciter").value = l.reciter; rebuildAudioSurahs();
      window.resumePending = l;
      const s = surahs.find(x => x.number === l.n);
      if (s) {
        audioSurah = s; $("audioSurah").value = String(l.n);
        safeText($("audioNowTitle"), s.englishName + " • " + s.name);
        safeText($("audioNowMeta"), l.label + " · tap play to continue at " + formatTime(l.t || 0));
        safeText($("audioCurrentTime"), formatTime(l.t || 0));
      }
    } else rebuildAudioSurahs();
    const r = json("read-last", null);
    if (r && Number($("readSurah").value) !== r.n) { $("readSurah").value = String(r.n); openReaderSurah(r.n).then(() => { pendingRead = r.i || 0; }); }
    else if (r) pendingRead = r.i || 0;
    document.dispatchEvent(new CustomEvent("appready"));
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})();
