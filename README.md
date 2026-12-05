# Nur-l-Qur'an

Read the Qur'an, listen to complete recitations, explore the 99 Names of Allah and memorise with **Hifz Teacher** — live, word-by-word recitation tracking using your browser's Arabic speech recognition.

- **App:** `hifz-teacher/` — a static, installable web app (PWA). No build step.
- **Landing page:** `index.html`
- **Data:** text, translation and audio from [AlQuran.cloud](https://alquran.cloud) / Islamic Network.

## Run locally

Serve the folder with any static server (service workers and the microphone need `https` or `localhost`):

```
python3 -m http.server 8080
```

Open `http://localhost:8080/hifz-teacher/` in Chrome.

## Hifz Teacher files

| File | Purpose |
| --- | --- |
| `index.html`, `style.css` | Interface |
| `script.js` | App logic: reading, audio, recitation tracking |
| `matcher.js` | Arabic word matching that tolerates speech-service spelling and mishearing |
| `names.js` | The 99 Names data |
| `sw.js`, `manifest.json`, `icon.svg` | Offline shell and install support |

## Notes

Speech recognition runs in the browser (best in Chrome) and needs an internet connection. It is a memorisation aid, not a Tajweed grader.
