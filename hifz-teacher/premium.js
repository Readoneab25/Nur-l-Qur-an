"use strict";
/* Nur-l-Qur'an Plus.
   While CONFIG.enforced is false everything is unlocked (testing). Flip it when billing is live.
   Honest limit: real, tamper-proof purchases need a store/backend (Play Billing / RevenueCat or your
   own server). This file holds the rules, the paywall and the adapter points so that step is small. */
(function (root) {
  const CONFIG = {
    enforced: false,
    plans: [
      { id: "monthly", name: "Monthly", price: "$2.99", note: "per month" },
      { id: "yearly", name: "Yearly", price: "$19.99", note: "best value · save 44%", best: true },
      { id: "lifetime", name: "Lifetime", price: "$49.99", note: "pay once" }
    ],
    checkoutUrl: "",          /* web checkout link (Paystack / Stripe), optional */
    licenseApi: "",           /* endpoint that verifies a code: POST {code} -> {valid, plan, until}, optional */
    betaCodes: [],            /* local codes for beta testers. They are visible in the source, so use only for betas. */
    freeAdhan: ["a9", "a7"],
    freeLimits: { offline: 3, playlists: 1 }
  };
  const BENEFITS = ["Unlimited offline recitations", "200+ more reciters", "All nature sounds, mixed together", "Studio sound enhancer", "Quran model engine (beta), no beeps", "Every adhan voice", "Unlimited playlists", "Full activity history"];
  const REASONS = {
    offline: "Free accounts can save " + CONFIG.freeLimits.offline + " recitations for offline listening.",
    playlists: "Free accounts can create " + CONFIG.freeLimits.playlists + " playlist.",
    ambience: "Free accounts can play the rain sound. Plus unlocks every sound and mixing.",
    enhancer: "The Studio, Voice, Bass and Night enhancer presets are part of Plus.",
    quranEngine: "The on-device Quran engine is part of Plus.",
    adhanVoice: "Free accounts can choose from " + CONFIG.freeAdhan.length + " adhan voices.",
    fullLibrary: "Plus unlocks the full library of 200+ reciters.",
    history: "Monthly history is part of Plus.",
    settings: "Support Nur-l-Qur'an and unlock everything."
  };
  const el = id => document.getElementById(id);
  const json = (k, fb) => { try { const v = cache.get(k); return v ? JSON.parse(v) : fb; } catch (_) { return fb; } };
  let chosen = "yearly", pw = null;

  const enforced = () => CONFIG.enforced || cache.get("plus-enforce") === "1";
  function entitlement() { const e = json("plus-ent", null); if (!e || !e.active) return null; if (e.until && e.until < Date.now()) return null; return e; }
  const isPlus = () => !!entitlement();
  function grant(e) { cache.set("plus-ent", JSON.stringify(Object.assign({ active: true }, e))); changed(); }
  function revoke() { cache.set("plus-ent", "{}"); changed(); }
  function changed() { decorate(); const s = el("plusState"); if (s) s.textContent = status(); document.dispatchEvent(new CustomEvent("plus")); }
  function status() { if (isPlus()) return "Active" + (entitlement().plan ? " · " + entitlement().plan : ""); return enforced() ? "Free" : "Everything is unlocked while testing"; }

  /* feature rules: returns true when the user may use the feature right now */
  function can(feature, arg) {
    if (!enforced() || isPlus()) return true;
    switch (feature) {
      case "offline": return arg < CONFIG.freeLimits.offline;
      case "playlists": return arg < CONFIG.freeLimits.playlists;
      case "ambience": return !!arg && arg.name === "rain" && (arg.active || []).every(n => n === "rain");
      case "enhancer": return arg === "off" || arg === "natural";
      case "adhanVoice": return CONFIG.freeAdhan.includes(arg);
      case "history": return arg !== "months";
      case "quranEngine": case "fullLibrary": return false;
      default: return true;
    }
  }
  function allow(feature, arg) { const ok = can(feature, arg); if (!ok) openPaywall(feature); return ok; }

  /* ---------- paywall ---------- */
  function build() {
    if (pw) return pw;
    pw = document.createElement("div"); pw.className = "sheet-root"; pw.id = "paywallSheet"; pw.hidden = true;
    pw.innerHTML = '<div class="sheet-backdrop" data-close></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Nur-l-Qur\'an Plus"><div class="sheet-grab"></div><div class="sheet-head"><h3>Plus</h3><button class="sheet-done" data-close type="button">Not now</button></div><div class="about"><h2>Nur-l-Qur\'an Plus</h2><p class="pw-reason" id="pwReason"></p><ul class="benefits" id="pwBenefits"></ul><div class="plans" id="pwPlans"></div><button class="primary-btn" id="pwBuy" type="button">Continue</button><p class="status-line" id="pwMsg" role="status" style="text-align:center"></p><button class="text-button" id="pwRestore" type="button">Restore purchases</button><button class="text-button" id="pwRedeem" type="button">Redeem a code</button></div></div>';
    document.body.append(pw);
    pw.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(pw); });
    el("pwBenefits").append(...BENEFITS.map(b => { const li = document.createElement("li"); li.textContent = b; return li; }));
    const plans = el("pwPlans");
    CONFIG.plans.forEach(p => {
      const b = document.createElement("button"); b.type = "button"; b.className = "plan" + (p.best ? " best" : ""); b.dataset.plan = p.id;
      const n = document.createElement("b"), pr = document.createElement("span"), nt = document.createElement("small"); n.textContent = p.name; pr.textContent = p.price; nt.textContent = p.note; b.append(n, pr, nt);
      b.addEventListener("click", () => { chosen = p.id; mark(); });
      plans.append(b);
    });
    el("pwBuy").addEventListener("click", () => purchase(chosen));
    el("pwRestore").addEventListener("click", restore);
    el("pwRedeem").addEventListener("click", () => askText("Enter your code", "Code", redeem));
    return pw;
  }
  const mark = () => document.querySelectorAll("#pwPlans .plan").forEach(b => b.setAttribute("aria-pressed", b.dataset.plan === chosen ? "true" : "false"));
  const msg = t => { const m = el("pwMsg"); if (m) m.textContent = t; };
  function openPaywall(feature) {
    build(); mark();
    if (isPlus()) { el("pwReason").textContent = "You have Plus. Thank you for supporting Nur-l-Qur'an."; el("pwBuy").hidden = true; el("pwPlans").hidden = true; }
    else { el("pwReason").textContent = REASONS[feature] || REASONS.settings; el("pwBuy").hidden = false; el("pwPlans").hidden = false; }
    msg(""); openSheet(pw);
  }
  async function purchase(planId) {
    const rc = root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Purchases;
    if (Platform.isNative && rc) {
      try {
        const o = await rc.getOfferings(), pkg = o.current && o.current.availablePackages.find(p => p.identifier.toLowerCase().includes(planId));
        if (!pkg) throw Error("Plan unavailable");
        const r = await rc.purchasePackage({ aPackage: pkg });
        if (r.customerInfo && r.customerInfo.entitlements.active.plus) { grant({ plan: planId, src: "store" }); msg("Plus is active. Thank you!"); }
      } catch (e) { msg(e && e.message ? e.message : "Purchase cancelled."); }
      return;
    }
    if (CONFIG.checkoutUrl) { Platform.openExternal(CONFIG.checkoutUrl + (CONFIG.checkoutUrl.includes("?") ? "&" : "?") + "plan=" + planId); msg("Complete your purchase, then use Redeem a code or Restore."); return; }
    msg("Plus purchases open with the store version of the app. While testing, ask the developer to enable it for you.");
  }
  async function restore() {
    const rc = root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Purchases;
    if (Platform.isNative && rc) { try { const r = await rc.restorePurchases(); if (r.customerInfo.entitlements.active.plus) { grant({ plan: "restored", src: "store" }); msg("Purchase restored."); } else msg("No purchase found for this account."); } catch (_) { msg("Couldn't restore. Try again."); } return; }
    msg("Restore works in the store version of the app.");
  }
  async function redeem(code) {
    code = String(code || "").trim();
    if (CONFIG.betaCodes.includes(code)) { grant({ plan: "beta", until: Date.now() + 30 * 86400000, src: "code" }); msg("Beta access active for 30 days."); return; }
    if (CONFIG.licenseApi && navigator.onLine) {
      try { const j = await (await fetch(CONFIG.licenseApi, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })).json(); if (j.valid) { grant({ plan: j.plan || "code", until: j.until || 0, src: "code" }); msg("Code accepted."); return; } } catch (_) {}
    }
    msg("That code isn't valid.");
  }

  /* ---------- developer controls (tap the version 7 times in About) ---------- */
  function openDev() {
    let d = el("devSheet");
    if (!d) {
      d = document.createElement("div"); d.className = "sheet-root"; d.id = "devSheet"; d.hidden = true;
      d.innerHTML = '<div class="sheet-backdrop" data-close></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Developer"><div class="sheet-grab"></div><div class="sheet-head"><h3>Developer</h3><button class="sheet-done" data-close type="button">Done</button></div><div class="about"><div class="group"><label class="row switch"><span>Enforce Plus limits<small>Preview what free users see</small></span><input type="checkbox" id="devEnforce"></label><label class="row switch"><span>Grant Plus on this device</span><input type="checkbox" id="devGrant"></label></div><p id="devInfo"></p></div></div>';
      document.body.append(d);
      d.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(d); });
      el("devEnforce").addEventListener("change", e => { cache.set("plus-enforce", e.target.checked ? "1" : "0"); changed(); });
      el("devGrant").addEventListener("change", e => { if (e.target.checked) grant({ plan: "dev", src: "dev" }); else revoke(); });
    }
    el("devEnforce").checked = cache.get("plus-enforce") === "1"; el("devGrant").checked = isPlus();
    el("devInfo").textContent = "Build " + Platform.build + " · " + Platform.platform + " · version " + Platform.version;
    openSheet(d);
  }
  let taps = 0, tapTimer = 0;
  function wireDev() { const v = document.querySelector(".about .ver"); if (v) v.addEventListener("click", () => { taps++; clearTimeout(tapTimer); tapTimer = setTimeout(() => taps = 0, 1500); if (taps >= 7) { taps = 0; closeSheet(el("aboutSheet")); setTimeout(openDev, 400); } }); }

  /* mark locked options with a small tag while limits are enforced */
  function decorate() {
    const lock = enforced() && !isPlus();
    [["soundPreset"], ["engineMode"], ["prVoice"]].forEach(([id]) => {
      const sel = el(id), lead = sel && sel.closest(".row") && sel.closest(".row").querySelector("span");
      if (!lead) return;
      let tag = lead.querySelector(".plus-tag");
      if (lock && !tag) { tag = document.createElement("em"); tag.className = "plus-tag"; tag.textContent = "PLUS"; lead.prepend(tag); }
      if (!lock && tag) tag.remove();
    });
    document.querySelectorAll("[data-amb]").forEach(b => b.classList.toggle("locked", lock && b.dataset.amb !== "rain"));
  }
  function wire() {
    const row = el("plusRow"); if (row) row.addEventListener("click", () => { closeSheet(el("settingsSheet")); setTimeout(() => openPaywall("settings"), 380); });
    wireDev(); decorate(); const s = el("plusState"); if (s) s.textContent = status();
    const eng = el("engineMode"); if (eng) eng.addEventListener("change", () => { if (eng.value === "quran" && !allow("quranEngine")) { eng.value = "google"; cache.set("opt-engineMode", "google"); } });
  }
  root.Premium = { CONFIG, enforced, isPlus, can, allow, openPaywall, grant, revoke, decorate };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})(typeof window !== "undefined" ? window : globalThis);
