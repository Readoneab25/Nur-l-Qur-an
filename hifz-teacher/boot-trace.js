"use strict";
/* Boot trace (native app only). Writes small notes to the native side as the page starts, so that if the
   phone's web view is killed we can see the last thing the page was doing, and how big it had grown.
   Does nothing in a normal browser. */
(function (root) {
  const cap = root.Capacitor;
  if (!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform())) return;
  const t0 = Date.now();
  const note = text => { try { const p = cap.Plugins && cap.Plugins.NurFocus; if (p && p.breadcrumb) p.breadcrumb({ text: "js " + ((Date.now() - t0) / 1000).toFixed(1) + "s " + String(text).slice(0, 160) }); } catch (_) {} };
  note("boot-trace started");
  root.addEventListener("error", e => note("ERROR " + (e.message || "") + " @" + String(e.filename || "").split("/").pop() + ":" + e.lineno));
  root.addEventListener("unhandledrejection", e => note("REJECTION " + String((e.reason && e.reason.message) || e.reason)));
  document.addEventListener("DOMContentLoaded", () => note("DOMContentLoaded nodes=" + document.getElementsByTagName("*").length));
  root.addEventListener("load", () => note("window load"));
  /* every network request: where it goes and how big it is */
  if (root.fetch) {
    const f = root.fetch.bind(root);
    root.fetch = function (input, init) {
      const url = String(typeof input === "string" ? input : (input && input.url) || ""); let short = url.replace(/^https?:\/\//, "").slice(0, 70);
      note("fetch " + short);
      return f(input, init).then(r => { note("  <- " + r.status + " " + (r.headers.get("content-length") || "?") + "B " + short.slice(0, 40)); return r; }, e => { note("  <- FAILED " + short.slice(0, 40)); throw e; });
    };
  }
  /* every call into the phone's native side (permissions, notifications, location...) */
  try {
    const orig = cap.nativePromise && cap.nativePromise.bind(cap);
    if (orig) cap.nativePromise = function (plugin, method, opts) { if (!(plugin === "NurFocus" && method === "breadcrumb")) note("native " + plugin + "." + method); return orig(plugin, method, opts); }; /* never log the logger itself */
  } catch (_) {}
  /* size check twice a second for the first 12 seconds */
  let n = 0;
  const tick = setInterval(() => {
    n++;
    const m = root.performance && performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + "MB" : "n/a";
    const d = document.documentElement, cs = getComputedStyle(d);
    note("tick heap=" + m + " nodes=" + document.getElementsByTagName("*").length + " page=" + d.scrollWidth + "x" + d.scrollHeight + " win=" + innerWidth + "x" + innerHeight + " stackH=" + cs.getPropertyValue("--stack-h").trim() + " liveH=" + cs.getPropertyValue("--live-h").trim());
    if (n >= 24) clearInterval(tick);
  }, 500);
  /* long tasks (page frozen for a while) */
  try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.duration > 300) note("LONG TASK " + Math.round(e.duration) + "ms"); })).observe({ entryTypes: ["longtask"] }); } catch (_) {}
})(typeof window !== "undefined" ? window : globalThis);
