/* Run after `npx cap add android`. Adds what the generated project does not have:
   permissions, the NurFocus plugin, the app version (from hifz-teacher/version.json) and release signing. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const cfg = JSON.parse(readFileSync("capacitor.config.json", "utf8"));
const ver = JSON.parse(readFileSync("hifz-teacher/version.json", "utf8"));
const pkg = cfg.appId, dir = join("android/app/src/main/java", ...pkg.split("."));
mkdirSync(dir, { recursive: true });
const ENGINE = process.env.ENGINE !== "0";
const ENGINE_FILES = ["NurRecognizerPlugin", "QuranAsrEngine", "ModelStore", "WordSegmenter", "HypothesisStabilizer", "AsrWord"];
for (const f of ["MainActivity", "NurFocusPlugin", "CrashGate", "NurAdhanPlugin", "NurMediaPlugin", "MediaService", "AdhanScheduler", "AdhanReceiver", "BootReceiver", "AdhanService", "AdhanActivity"]) {
  writeFileSync(join(dir, f + ".java"), readFileSync(`native/android/${f}.java.tpl`, "utf8").replaceAll("__PACKAGE__", pkg).replaceAll("__APP_URL__", (cfg.server && cfg.server.url) || "").replaceAll("__ENGINE_REGISTER__", ENGINE ? "registerPlugin(NurRecognizerPlugin.class);" : ""));
}
if (ENGINE) for (const f of ENGINE_FILES) writeFileSync(join(dir, f + ".java"), readFileSync(`native/android/${f}.java.tpl`, "utf8").replaceAll("__PACKAGE__", pkg));

/* manifest permissions */
const mf = "android/app/src/main/AndroidManifest.xml";
let xml = readFileSync(mf, "utf8");
const perms = ["USE_FULL_SCREEN_INTENT", "REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", "ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS", "POST_NOTIFICATIONS", "SCHEDULE_EXACT_ALARM", "VIBRATE", "WAKE_LOCK",
  "ACCESS_NOTIFICATION_POLICY", "FOREGROUND_SERVICE", "FOREGROUND_SERVICE_MEDIA_PLAYBACK", "RECEIVE_BOOT_COMPLETED"];
const add = perms.filter(p => !xml.includes(`android.permission.${p}"`)).map(p => `    <uses-permission android:name="android.permission.${p}" />`).join("\n");
/* CrashGate becomes the launcher; it opens MainActivity, or shows the error if the last run crashed. */
xml = xml.replace(/(<activity[^>]*android:name="\.MainActivity"[\s\S]*?)<intent-filter>[\s\S]*?<\/intent-filter>/, "$1");
xml = xml.replace("</application>", `        <activity android:name=".AdhanActivity" android:exported="false" android:launchMode="singleInstance" android:excludeFromRecents="true"
            android:showWhenLocked="true" android:turnScreenOn="true" android:theme="@android:style/Theme.DeviceDefault.NoActionBar" />
        <service android:name=".AdhanService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
        <service android:name=".MediaService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
        <receiver android:name=".AdhanReceiver" android:exported="false" />
        <receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
            </intent-filter>
        </receiver>
        <activity android:name=".CrashGate" android:exported="true" android:theme="@android:style/Theme.DeviceDefault.Light.NoActionBar">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>`);
xml = xml.replace("</manifest>", add + "\n    <queries>\n        <intent><action android:name=\"android.speech.RecognitionService\" /></intent>\n    </queries>\n</manifest>");
writeFileSync(mf, xml);

/* adhan sound for notifications: Android plays a notification sound from a file inside the app (res/raw).
   Default is Mishary Alafasy, the same as the app default. Override with the ADHAN_URL variable.
   Use a short recording: Android may cut long notification sounds. */
const adhanUrl = process.env.ADHAN_URL || "https://cdn.aladhan.com/audio/adhans/a9.mp3";
try {
  const r = await fetch(adhanUrl); if (!r.ok) throw new Error("HTTP " + r.status);
  const raw = "android/app/src/main/res/raw"; mkdirSync(raw, { recursive: true });
  writeFileSync(join(raw, "adhan.mp3"), Buffer.from(await r.arrayBuffer()));
  console.log("Adhan sound added from " + adhanUrl);
} catch (e) { console.warn("::warning::Could not download the adhan sound (" + e.message + "). Alarms will use the default notification sound."); }

/* app icon from app-icon/icon.svg (replace that file to change the logo) */
try { await (await import("./make-icons.mjs")).makeIcons(); } catch (e) { console.warn("::warning::Icon step skipped: " + e.message); }

/* Offline Quran engine: the official sherpa-onnx Android release (pinned and checksum-verified). */
const SHERPA = { version: "2.0.4", sha256: "1a0408dd0b315e20c2f7a340476c56e5581e923f44e0dc38e9f7750640905efc" };
if (ENGINE) {
  const { createHash } = await import("node:crypto");
  const url = `https://github.com/k2-fsa/sherpa-onnx/releases/download/v${SHERPA.version}/sherpa-onnx-${SHERPA.version}.aar`;
  const r = await fetch(url); if (!r.ok) throw new Error("sherpa-onnx download failed: HTTP " + r.status);
  const bytes = Buffer.from(await r.arrayBuffer());
  const got = createHash("sha256").update(bytes).digest("hex");
  if (got !== SHERPA.sha256) throw new Error(`sherpa-onnx checksum mismatch: expected ${SHERPA.sha256}, got ${got}`);
  mkdirSync("android/app/libs", { recursive: true });
  writeFileSync(`android/app/libs/sherpa-onnx-${SHERPA.version}.aar`, bytes);
  let gg = readFileSync("android/app/build.gradle", "utf8");
  gg = gg.replace("dependencies {", `dependencies {\n    implementation files('libs/sherpa-onnx-${SHERPA.version}.aar')`);
  gg = gg.replace("defaultConfig {", "defaultConfig {\n        ndk { abiFilters 'arm64-v8a' }");
  writeFileSync("android/app/build.gradle", gg);
  console.log("Engine: sherpa-onnx " + SHERPA.version + " added (arm64-v8a only)");
}

/* version + signing */
const gf = "android/app/build.gradle";
let g = readFileSync(gf, "utf8");
g = g.replace(/versionCode \d+/, `versionCode ${Number(ver.build) || 1}`).replace(/versionName "[^"]*"/, `versionName "${ver.version || "1.0.0"}"`);
const signing = `
    signingConfigs {
        release {
            if (System.getenv("KEYSTORE_FILE")) {
                storeFile file(System.getenv("KEYSTORE_FILE"))
                storePassword System.getenv("KEYSTORE_PASSWORD")
                keyAlias System.getenv("KEY_ALIAS")
                keyPassword System.getenv("KEY_PASSWORD")
            }
        }
    }
`;
g = g.replace("    buildTypes {", signing + "    buildTypes {");
g = g.replace("        release {\n            minifyEnabled true", "        release {\n            if (System.getenv(\"KEYSTORE_FILE\")) { signingConfig signingConfigs.release }\n            minifyEnabled true");
/* a debug build signed with the same key lets every build update the previous one */
g = g.replace("    buildTypes {", "    buildTypes {\n        debug {\n            if (System.getenv(\"KEYSTORE_FILE\")) { signingConfig signingConfigs.release }\n        }");
writeFileSync(gf, g);
console.log(`Prepared Android project: ${pkg}, version ${ver.version} (code ${ver.build})`);
