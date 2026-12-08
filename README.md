# Nur-l-Qur'an

One Islamic app: **Hifz Teacher** (live recitation tracking), Qur'an reader, recitations with offline saving, prayer times with adhan, Qibla, azkar and dua, tasbih, the 99 Names, and a Home page with your history, favorites and playlists.

- **App:** `hifz-teacher/`, a static, installable web app (PWA). No build step.
- **Landing page:** `index.html`

## Modules (`hifz-teacher/`)

| File | Purpose |
| --- | --- |
| `index.html`, `style.css` | Interface (iOS structure, Nothing-style look, auto dark/light) |
| `script.js` | Navigation, Hifz, reader, audio, offline saving, pickers and sheets |
| `matcher.js` | Tolerant Arabic word matching for recitation tracking |
| `engine.js` | Optional on-device Qur'an speech model (beta) |
| `ambience.js` | Live-synthesised nature sounds |
| `extras.js` | Favorites, playlists, resume, reading controls, settings |
| `prayer.js` | Prayer times (AlAdhan), adhan, notifications, calendar export, Qibla |
| `azkar.js` | Azkar library (cached) and tasbih |
| `activity.js`, `home.js` | History and the Home page |
| `names.js` | The 99 Names |
| `sw.js`, `manifest.json`, `icon*.png/svg` | Offline shell and install support |

## Data sources

Qur'an text and translation: AlQuran.cloud. Recitations: Islamic Network CDN and MP3Quran. Prayer times and adhan recordings: AlAdhan.com. Azkar: open dataset (nawafalqari/azkar-api). Audio and text keep their owners' licences: check them before any paid or app-store release.

## Roadmap

1. Finish features, then choose premium ones.
2. Move to a native shell (for example Capacitor) for real prayer alarms, true background audio and store distribution.

## v8 additions

| File | Purpose |
| --- | --- |
| `platform.js` | One bridge for everything a browser restricts (location, alarms, haptics, share, store). Uses Capacitor plugins when wrapped as a real app. |
| `premium.js` | Nur-l-Qur'an Plus rules, paywall and billing adapter points. `CONFIG.enforced` is `false` while testing. |
| `updates.js`, `version.json` | New-version banner, "What's new", forced and store-update prompts. Edit `version.json` to ship a notice. |
| `docs/NATIVE.md` | Step-by-step guide to turn the web app into an Android/iOS app. |
