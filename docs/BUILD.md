# Building the Android app on GitHub (no computer needed)

## How updates work
- The app is a thin native shell that **loads your deployed site** (the Cloudflare URL). Push to GitHub, Cloudflare deploys, and the app shows the new version next time it opens (the service worker also keeps it working offline).
- You only rebuild the app when the **native** side changes: a new plugin, new permission, new icon, or when you want a new store version. Everything inside `hifz-teacher/` updates by pushing.
- Always raise `build` in `hifz-teacher/version.json` and `hifz-teacher/platform.js` together.

## One-time setup (phone browser is enough)
1. Repo -> **Settings -> Secrets and variables -> Actions -> Variables** -> New repository variable:
   - `APP_URL` = your Cloudflare site address, for example `https://nur-l-quran.pages.dev` (no `/hifz-teacher` unless the app is served from that path; use the exact address that opens the app)
   - `APP_ID` = `com.nurulquran.hifz` (or your own, lowercase, like `com.yourname.nurulquran`). **It can never change after you publish**, so decide now.
2. Make a signing key (once). Open the repo, tap **Code -> Codespaces -> Create codespace**, open its terminal and run:
   ```
   keytool -genkeypair -v -keystore release.jks -alias nur -keyalg RSA -keysize 2048 -validity 10000 -storepass CHOOSE_A_PASSWORD -keypass CHOOSE_A_PASSWORD -dname "CN=Nur-l-Qur'an, O=YourName, C=NG"
   base64 -w0 release.jks
   ```
   Copy the long text it prints. **Also download `release.jks` and keep it somewhere safe (cloud drive plus another copy). If it is lost you can never update the app under the same signature.** Then delete the codespace.
3. Repo -> Settings -> Secrets and variables -> Actions -> **Secrets** -> add:
   - `ANDROID_KEYSTORE_BASE64` = the long text
   - `ANDROID_KEYSTORE_PASSWORD` = your password
   - `ANDROID_KEY_ALIAS` = `nur`
   - `ANDROID_KEY_PASSWORD` = your password

## Build
Repo -> **Actions -> Build Android app -> Run workflow**. In about 10 to 15 minutes the **Releases** page gets:
- `Nur-l-Quran-<version>.apk`: share this link; people install it on their phones.
- `Nur-l-Quran-<version>.aab`: the file for Google Play.

Without the signing secrets you still get a debug `.apk`, but it cannot update an app installed from a different build, so add the secrets before sharing it.

## Notes
- If `APP_URL` is empty the app is built in *bundled* mode: files are packed inside the APK and it will not auto-update.
- Hifz in the app uses Android's own speech recogniser through `native-speech.js`; the browser engine (`engine.js`) stays optional.
- Do Not Disturb: the first time Hifz starts, the app asks the user to allow access, then silences interruptions only while listening.
- Prayer alarms use `@capacitor/local-notifications`. The adhan sound for notifications still needs a short `adhan.wav` placed in `android/app/src/main/res/raw/` (planned: copy it from `native/android/res/raw/` in `scripts/prepare-android.mjs`).

## App icon
Replace `app-icon/icon.svg` (full artwork, square) and optionally `app-icon/foreground.svg` (just the symbol on transparent) and build again. The workflow generates every launcher icon size from them. Set the repository variable `ICON_BG` (for example `#0c0c0f`) to change the adaptive-icon background colour.

## What runs natively
- **Adhan:** real Android alarms (one per prayer) start a foreground service that plays the adhan and shows a full-screen prayer card over the lock screen. It works with the app closed and after a restart. The app reschedules about 7 days ahead every time it opens, so open it at least once a week.
- **Now playing:** a notification and lock-screen controls (play, pause, next, previous, seek) while a recitation plays.
- **Permissions centre:** Settings -> App permissions shows each permission, what is missing, and opens the right Android screen. A guided setup also appears on first launch.
- **Phones that kill background apps (Infinix/Tecno/Xiaomi/Huawei and others):** allow "Autostart" and set battery to "Unrestricted/No restrictions" for the app, or the adhan can be blocked by the phone itself.

## Offline Quran engine (branch engine/native-quran-asr)
`npm run android:prepare` adds the pinned sherpa-onnx 2.0.4 Android library (checksum-verified, arm64 only) and the engine classes. Set `ENGINE=0` to build without it. Models are downloaded by the user inside the app, never bundled.
