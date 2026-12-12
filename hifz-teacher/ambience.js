"use strict";
/* Nature ambience for Qur'an listening. Real recordings (sounds/sounds.json) when available,
   otherwise synthesised live with Web Audio, so it also works offline and in the background. */
(function (root) {
  let ctx = null, master = null, volume = 0.5;
  const running = new Map(), buffers = {};

  function context() {
    if (!ctx) {
      const C = root.AudioContext || root.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain(); master.gain.value = volume * 0.55; master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (_) {} }
    return ctx;
  }
  function noise(kind) {
    if (buffers[kind]) return buffers[kind];
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "white") d[i] = w * 0.5;
      else if (kind === "pink") { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
      else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    return (buffers[kind] = buf);
  }
  function loop(kind) { const s = ctx.createBufferSource(); s.buffer = noise(kind); s.loop = true; s.start(0, Math.random() * 3); return s; }
  function filt(type, f, q) { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; return n; }
  function amp(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function lfo(rate, depth, target) { const o = ctx.createOscillator(), g = amp(depth); o.frequency.value = rate; o.connect(g); g.connect(target); o.start(); return () => { try { o.stop(); } catch (_) {} }; }
  function burst(out, o) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = filt("highpass", o.hp), t = ctx.currentTime;
    s.buffer = noise("white");
    g.gain.setValueAtTime(o.peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 3, o.dur + 0.05);
  }
  function timer(fn, minMs, maxMs) {
    let id = 0, dead = false;
    const next = () => { id = setTimeout(() => { if (dead) return; fn(); next(); }, minMs + Math.random() * (maxMs - minMs)); };
    next();
    return () => { dead = true; clearTimeout(id); };
  }
  const src = n => () => { try { n.stop(); } catch (_) {} };

  const SOUNDS = {
    rain(out, stops) {
      const n = loop("pink"), hp = filt("highpass", 600), lp = filt("lowpass", 8500), g = amp(0.9);
      n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out); stops.push(src(n));
      const n2 = loop("white"), bp = filt("bandpass", 4200, 0.7), g2 = amp(0.18);
      n2.connect(bp); bp.connect(g2); g2.connect(out); stops.push(src(n2));
      stops.push(timer(() => burst(out, { hp: 2500, peak: 0.12, dur: 0.03 }), 30, 160));
    },
    water(out, stops) {
      const n = loop("brown"), bp = filt("bandpass", 520, 0.9), g = amp(1.4);
      n.connect(bp); bp.connect(g); g.connect(out); stops.push(src(n), lfo(0.18, 160, bp.frequency));
      const n2 = loop("pink"), bp2 = filt("bandpass", 1500, 1.2), g2 = amp(0.5);
      n2.connect(bp2); bp2.connect(g2); g2.connect(out); stops.push(src(n2), lfo(0.43, 420, bp2.frequency));
    },
    fire(out, stops) {
      const n = loop("brown"), lp = filt("lowpass", 380), g = amp(0.7);
      n.connect(lp); lp.connect(g); g.connect(out); stops.push(src(n));
      stops.push(timer(() => burst(out, { hp: 1200 + Math.random() * 1500, peak: 0.25 + Math.random() * 0.5, dur: 0.02 + Math.random() * 0.05 }), 40, 420));
    },
    thunder(out, stops) {
      const roll = () => {
        const n = loop("brown"), lp = filt("lowpass", 140 + Math.random() * 80), g = ctx.createGain(), t = ctx.currentTime, dur = 3 + Math.random() * 3;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.4, t + 0.5 + Math.random() * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        n.connect(lp); lp.connect(g); g.connect(out); n.stop(t + dur + 0.1);
        burst(out, { hp: 300, peak: 0.35, dur: 0.25 });
      };
      roll(); stops.push(timer(roll, 6000, 15000));
    },
    birds(out, stops) {
      const chirp = () => {
        const base = 2200 + Math.random() * 2400, count = 2 + Math.floor(Math.random() * 4);
        for (let k = 0; k < count; k++) {
          const t = ctx.currentTime + k * (0.11 + Math.random() * 0.06), o = ctx.createOscillator(), g = ctx.createGain(), f0 = base * (1 + Math.random() * 0.2);
          o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (Math.random() < 0.5 ? 1.35 : 0.75), t + 0.08);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1 + Math.random() * 0.08, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
          o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.12);
        }
      };
      chirp(); stops.push(timer(chirp, 900, 4200));
    },
    wind(out, stops) {
      const n = loop("pink"), bp = filt("bandpass", 420, 0.6), g = amp(0.9);
      n.connect(bp); bp.connect(g); g.connect(out); stops.push(src(n), lfo(0.07, 260, bp.frequency), lfo(0.11, 0.4, g.gain));
    }
  };

  /* Real recordings (optional): sounds/sounds.json maps a name to a file or link. A real recording replaces the
     synthesised sound of the same name; any new name becomes an extra tile. Nothing here is required. */
  const samples = {}, decoded = {};
  async function loadManifest() {
    try {
      const r = await fetch("./sounds/sounds.json", { cache: "no-cache" }); if (!r.ok) return;
      const j = await r.json(), list = j && j.sounds ? j.sounds : {};
      Object.keys(list).forEach(k => { if (list[k] && list[k].url) samples[k] = list[k]; });
      root.Ambience.extra = Object.keys(samples).filter(k => !SOUNDS[k]).map(k => ({ name: k, label: samples[k].label || k.replace(/^./, c => c.toUpperCase()) }));
      document.dispatchEvent(new CustomEvent("ambiencemanifest"));
    } catch (_) {}
  }
  async function sampleBuffer(name) {
    if (decoded[name]) return decoded[name];
    const r = await fetch(samples[name].url); if (!r.ok) throw Error("HTTP " + r.status);
    return (decoded[name] = await ctx.decodeAudioData(await r.arrayBuffer()));
  }
  /* Long recordings are streamed instead of decoded: a 4 minute stereo file would otherwise take ~85 MB of memory. */
  function startStream(name, entry) {
    const a = new Audio(); a.crossOrigin = "anonymous"; a.loop = true; a.preload = "auto"; a.src = samples[name].url;
    let node;
    const failed = () => {
      if (running.get(name) !== entry) return;
      delete samples[name]; running.delete(name);
      try { a.pause(); } catch (_) {}
      if (SOUNDS[name]) start(name);
    };
    try { node = ctx.createMediaElementSource(a); node.connect(entry.gain); } catch (_) { failed(); return; }
    a.addEventListener("error", failed, { once: true });
    a.play().then(() => entry.gain.gain.setTargetAtTime(samples[name].gain || 1, ctx.currentTime, 0.6)).catch(failed);
    entry.stops.push(() => { try { a.pause(); a.removeAttribute("src"); a.load(); node.disconnect(); } catch (_) {} });
  }
  function startSample(name) {
    const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(master);
    const entry = { gain, stops: [] }; running.set(name, entry);
    if (samples[name].stream) { startStream(name, entry); return; }
    sampleBuffer(name).then(buf => {
      if (running.get(name) !== entry) return;
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(gain); s.start(0, Math.random() * Math.max(0, buf.duration - 1));
      entry.stops.push(() => { try { s.stop(); } catch (_) {} });
      gain.gain.setTargetAtTime(samples[name].gain || 1, ctx.currentTime, 0.6);
    }).catch(() => {
      delete samples[name]; running.delete(name);
      if (SOUNDS[name]) start(name); /* real file failed: use the synthesised sound */
    });
  }
  function start(name) {
    if (running.has(name) || !context()) return;
    if (samples[name]) { startSample(name); return; }
    if (!SOUNDS[name]) return;
    const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(master);
    const stops = []; SOUNDS[name](gain, stops);
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
    running.set(name, { gain, stops });
  }
  function stop(name) {
    const r = running.get(name); if (!r) return;
    running.delete(name);
    r.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
    setTimeout(() => { r.stops.forEach(f => { try { f(); } catch (_) {} }); try { r.gain.disconnect(); } catch (_) {} }, 1600);
  }
  /* selected: array of names; on: whether they should currently be audible */
  function apply(selected, on) {
    const want = on ? new Set(selected) : new Set();
    [...running.keys()].forEach(k => { if (!want.has(k)) stop(k); });
    want.forEach(start);
  }
  function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.setTargetAtTime(volume * 0.55, ctx.currentTime, 0.1); }

  /* Extra tiles for recordings that have no built-in name. Waits a moment so the page's own tile code runs first,
     and never adds a tile that already exists. */
  function ensureTiles() {
    const grid = document.querySelector(".amb-grid"); if (!grid) return;
    (root.Ambience.extra || []).forEach(x => {
      if (grid.querySelector('[data-amb="' + x.name + '"]')) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "amb"; b.dataset.amb = x.name; b.setAttribute("aria-pressed", "false");
      b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 9c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 15c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/></svg>';
      b.append(document.createTextNode(x.label));
      b.addEventListener("click", () => {
        if (typeof ambOn === "undefined") return;
        if (!ctx && !context()) return;
        if (!ambOn.has(x.name) && root.Premium && !root.Premium.allow("ambience", { name: x.name, active: [...ambOn] })) return;
        if (ambOn.has(x.name)) ambOn.delete(x.name); else ambOn.add(x.name);
        if (typeof refreshAmbTiles === "function") refreshAmbTiles();
        if (typeof syncAmbience === "function") syncAmbience();
      });
      grid.append(b);
    });
    if (root.Premium && root.Premium.decorate) root.Premium.decorate();
  }
  document.addEventListener("ambiencemanifest", () => setTimeout(ensureTiles, 800));

  root.Ambience = { context, apply, setVolume, names: Object.keys(SOUNDS), extra: [] };
  loadManifest();
})(typeof window !== "undefined" ? window : globalThis);
