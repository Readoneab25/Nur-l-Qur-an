/* Easier navigation: Home shortcuts, reciter faces, Listen jump bar. Adds to the page only. */
(() => {
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html || ""; return e; };
  const go = page => $('.nav-btn[data-page="' + page + '"]').click();

  // Home: one tap to the tools that sat under More
  const qa = el("div", "qa");
  [["prayerPage", "Prayer"], ["qiblaPage", "Qibla"], ["azkarPage", "Azkar"], ["tasbihPage", "Tasbih"], ["namesPage", "Names"]].forEach(([id, name]) => {
    const tile = $('.more-tile[data-go="' + id + '"]'); if (!tile) return;
    const b = el("button", "", "<i>" + tile.querySelector("svg").outerHTML + "</i>" + name);
    b.type = "button"; b.onclick = () => tile.click(); qa.append(b);
  });
  $("#homePrayer").after(qa);

  // Reciter faces: photos come from reciters/photos.json (read by script.js), else initials
  const select = $("#audioReciter"), strips = [];
  const initials = t => t.split(/[\s-]+/).filter(w => /^\p{L}/u.test(w) && !/^(al|as|ar|ash|sheikh)$/i.test(w)).slice(0, 2).map(w => w[0]).join("");
  function card() {
    const c = el("div", "card", '<div class="section-heading"><h2>Reciters</h2></div><div class="rc"></div>');
    strips.push(c.querySelector(".rc")); return c;
  }
  function mark() {
    strips.forEach(s => [...s.children].forEach(b => b.setAttribute("aria-pressed", b.dataset.v === select.value)));
  }
  function fill() {
    strips.forEach(strip => {
      strip.textContent = "";
      // main reciters only; the 200+ extra ones stay in the searchable list
      [...select.options].filter(o => !o.disabled && (!o.value.startsWith("mq:") || o.value.startsWith("mq:static:") || o.value === select.value)).forEach(o => {
        const name = o.textContent.trim(), b = el("button", "", "<i></i><span></span>"), face = b.firstChild;
        b.type = "button"; b.dataset.v = o.value; face.textContent = initials(name); b.lastChild.textContent = name;
        const url = window.reciterPhoto ? window.reciterPhoto(o.value) : "";
        if (url) { const img = new Image(); img.onload = () => { face.textContent = ""; face.style.backgroundImage = 'url("' + url.replace(/"/g, "%22") + '")'; }; img.src = url; }
        b.onclick = () => { window.chooseReciter(o.value, name); mark(); if (document.body.dataset.page !== "audioPage") go("audioPage"); };
        strip.append(b);
      });
    });
    mark();
  }
  qa.after(card());
  const player = $("#audioPage .now-playing");
  player.after(card());
  new MutationObserver(fill).observe(select, { childList: true, subtree: true });
  select.addEventListener("change", mark);
  document.addEventListener("reciterphotos", fill);
  fill();

  // Listen: jump straight to a section
  const jump = el("div", "jump");
  [["Player", ".now-playing"], ["Reciters", ".rc"], ["Playlists", "#playlistList"], ["Sounds", ".amb-grid"], ["Saved", "#offlineList"]].forEach(([name, sel]) => {
    const b = el("button", ""); b.type = "button"; b.textContent = name;
    b.onclick = () => { const t = $("#audioPage " + sel); (t.closest(".card") || t).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };
    jump.append(b);
  });
  player.before(jump);
})();
