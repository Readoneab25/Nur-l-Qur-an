# Turning Nur-l-Qur'an into a real Android (and iOS) app

The web app already routes everything the browser restricts through `hifz-teacher/platform.js`.
Wrapping it with Capacitor makes those same calls use native features, so almost no feature code changes.

## 1. One-time setup (on a computer)

```
npm init -y
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Nur-l-Qur'an" com.yourname.nurulquran --web-dir hifz-teacher
npx cap add android
```

Plugins that match what the app already calls:

| Web feature today | Native plugin |
| --- | --- |
| Location (`Platform.getLocation`) | `@capacitor/geolocation` |
| Prayer alarms + adhan sound (`Platform.schedulePrayerAlarms`) | `@capacitor/local-notifications` (exact alarms) |
| Haptics, Share, Browser | `@capacitor/haptics`, `@capacitor/share`, `@capacitor/browser` |
| Keep screen awake | `@capacitor-community/keep-awake` |
| Background audio + lock-screen controls | a media-session / foreground-service audio plugin |
| Purchases (`Premium.purchase`) | RevenueCat (`@revenuecat/purchases-capacitor`) or Play Billing |
| Over-the-air updates | Capgo / Capawesome Live Update / Appflow |

Android manifest permissions: `ACCESS_COARSE_LOCATION`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `WAKE_LOCK`.
Put the adhan as `android/app/src/main/res/raw/adhan.wav` and create a notification channel named `adhan` that uses it.

## 2. Updates (your vision)

1. **Small updates, silently.** Use an OTA plugin. It downloads the new `hifz-teacher/` files when the user is online and applies them on next launch. No store release needed.
2. **Major updates, with a prompt.** Raise `storeMinBuild` in `hifz-teacher/version.json`. Old native builds show "A major update is available" and open the Play Store (`Platform.storeUrls.android`).
3. **Blocking updates.** Raise `minSupportedBuild` to force very old builds to update (security fixes, API changes).
4. Always raise `build` in both `platform.js` (CONFIG.build) and `version.json` for every release.

## 3. Before you charge money

- Get permission or licences for third-party audio and text (AlQuran.cloud, Islamic Network, MP3Quran, adhan recordings, azkar dataset).
- Set `Premium.CONFIG.enforced = true` only when real billing works; the web code cannot protect a purchase on its own.
- Add a privacy policy page (location, local history) before publishing.
