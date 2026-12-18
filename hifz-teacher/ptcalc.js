"use strict";
/* Prayer times calculated on the phone (no internet needed). Standard astronomical formulas, the same ones
   most prayer apps use. The app prefers the Aladhan service when online and uses this as the safety net. */
(function (root) {
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const sin = d => Math.sin(d * D2R), cos = d => Math.cos(d * D2R), tan = d => Math.tan(d * D2R);
  const asin = x => Math.asin(x) * R2D, acos = x => Math.acos(x) * R2D, acot = x => Math.atan(1 / x) * R2D, atan2 = (y, x) => Math.atan2(y, x) * R2D;
  const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  /* Aladhan method ids -> [fajr angle, maghrib (angle, or "N min" after sunset), isha (angle, or "N min" after maghrib)] */
  const M = {
    0: [16, "4", 14], 1: [18, 0, 18], 2: [15, 0, 15], 3: [18, 0, 17], 4: [18.5, 0, "90 min"], 5: [19.5, 0, 17.5],
    7: [17.7, "4.5", 14], 8: [19.5, 0, "90 min"], 9: [18, 0, 17.5], 10: [18, 0, "90 min"], 11: [20, 0, 18], 12: [12, 0, 12],
    13: [18, 0, 17], 14: [16, 0, 15], 15: [18, 0, 18], 16: [18.2, 0, 18.2], 17: [20, 0, 18], 18: [18, 0, 18], 19: [18, 0, 17],
    20: [20, 0, 18], 21: [19, 0, 17], 22: [18, 0, "77 min"], 23: [18, 0, 18]
  };
  function params(id) {
    const m = M[id] || M[3];
    return { fajr: m[0], maghrib: m[1], isha: m[2] };
  }
  function julian(y, m, d) { if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; }
  function sun(jd) {
    const D = jd - 2451545.0, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
    const RA = fix(atan2(cos(e) * sin(L), cos(L)) / 15, 24);
    return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - RA };
  }

  function day(y, mo, d, lat, lon, tz, methodId, school) {
    const p = params(methodId), jd0 = julian(y, mo, d) - lon / (15 * 24);
    const mid = t => fix(12 - sun(jd0 + t).eqt, 24);
    const angleTime = (angle, t, ccw) => {
      const decl = sun(jd0 + t).decl, noon = mid(t);
      const x = (-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat));
      const h = acos(x) / 15;
      return noon + (ccw ? -h : h);
    };
    const asrTime = (factor, t) => { const decl = sun(jd0 + t).decl; return angleTime(-acot(factor + tan(Math.abs(lat - decl))), t, false); };
    const t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 18 };
    Object.keys(t).forEach(k => t[k] /= 24);
    const r = {};
    r.fajr = angleTime(p.fajr, t.fajr, true);
    r.sunrise = angleTime(0.833, t.sunrise, true);
    r.dhuhr = mid(t.dhuhr);
    r.asr = asrTime(school === 1 ? 2 : 1, t.asr);
    r.sunset = angleTime(0.833, t.sunset, false);
    r.maghrib = typeof p.maghrib === "string" ? r.sunset + parseFloat(p.maghrib) / 60 : (p.maghrib ? angleTime(p.maghrib, t.maghrib, false) : r.sunset);
    r.isha = typeof p.isha === "string" ? 0 : angleTime(p.isha, t.isha, false);
    const off = tz - lon / 15;
    Object.keys(r).forEach(k => { if (!Number.isNaN(r[k])) r[k] += off; });
    if (typeof p.isha === "string") r.isha = r.maghrib + parseFloat(p.isha) / 60;
    /* high latitudes (or a missing twilight angle in summer): one-seventh-of-the-night rule */
    const night = fix(r.sunrise - r.sunset, 24), cap = night / 7;
    if (Number.isNaN(r.fajr) || (Math.abs(lat) > 48 && fix(r.sunrise - r.fajr, 24) > cap)) r.fajr = r.sunrise - cap;
    if (typeof p.isha !== "string" && (Number.isNaN(r.isha) || (Math.abs(lat) > 48 && fix(r.isha - r.sunset, 24) > cap))) r.isha = r.sunset + cap;
    return r;
  }
  const hhmm = h => { if (Number.isNaN(h)) return "--:--"; h = fix(h + 0.5 / 60, 24); const H = Math.floor(h), Mi = Math.floor((h - H) * 60); return String(H).padStart(2, "0") + ":" + String(Mi).padStart(2, "0"); };
  function hijri(date) {
    try {
      const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).formatToParts(date);
      const g = t => (parts.find(p => p.type === t) || {}).value || "";
      return { d: g("day"), m: g("month"), y: String(g("year")).replace(/\D/g, "") };
    } catch (_) { return { d: "", m: "", y: "" }; }
  }
  /* One calendar month in the same shape the Aladhan service returns, so the rest of the app needs no changes. */
  function month(y, mo, lat, lon, methodId, school) {
    const n = new Date(y, mo, 0).getDate(), days = [];
    for (let d = 1; d <= n; d++) {
      const date = new Date(y, mo - 1, d, 12), tz = -date.getTimezoneOffset() / 60;
      const r = day(y, mo, d, +lat, +lon, tz, +methodId, +school || 0);
      days.push({ d, h: hijri(date), t: { Fajr: hhmm(r.fajr), Sunrise: hhmm(r.sunrise), Dhuhr: hhmm(r.dhuhr), Asr: hhmm(r.asr), Maghrib: hhmm(r.maghrib), Isha: hhmm(r.isha) } });
    }
    return days;
  }
  root.PTCalc = { month, day };
})(typeof window !== "undefined" ? window : globalThis);
