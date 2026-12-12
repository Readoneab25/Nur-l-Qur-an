/* Writes capacitor.config.json.
   APP_URL set  -> "live" app: the native shell loads your deployed site, so every push that deploys
                   (Cloudflare) updates the app by itself. The site's service worker keeps it working offline.
   APP_URL empty -> "bundled" app: the files in hifz-teacher/ are packed inside the app (no auto-update). */
import { writeFileSync } from "node:fs";
const appId = process.env.APP_ID || "com.nurulquran.hifz";
const url = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
const cfg = {
  appId,
  appName: "Nur-l-Qur'an",
  webDir: "hifz-teacher",
  android: { allowMixedContent: false }
};
if (url) {
  cfg.server = { url: url + "/", cleartext: false, allowNavigation: [new URL(url).host, "*.alquran.cloud", "*.islamic.network", "*.mp3quran.net", "*.cdn.islamic.network"] };
}
writeFileSync("capacitor.config.json", JSON.stringify(cfg, null, 2) + "\n");
console.log(url ? "Live mode: loading " + url : "Bundled mode: no APP_URL set, files are packed into the app");
