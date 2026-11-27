# Nur-l-Qur'an · نور القرآن

A free web app for reading the Qur'an, listening to continuous Surah recitations, exploring the 99 Names of Allah, and practising Hifz with browser speech recognition.

## Live

- **Hifz Teacher (main app):** https://readoneab25.github.io/Nur-l-Qur-an/hifz-teacher/
- **Landing page:** https://readoneab25.github.io/Nur-l-Qur-an/

## Features

- **Hifz Teacher** — continuous Arabic speech recognition, word-level progress, vibration alerts
- **Read Quran** — Uthmani text + English translation (AlQuran.cloud)
- **Recitations** — full-Surah continuous audio (multiple reciters)
- **99 Names of Allah** — searchable Asma ul Husna
- Installable PWA (Chrome / Edge)

## Notes

- Speech recognition works best in recent **Chrome**-based browsers with microphone permission and an internet connection.
- Recognition can make mistakes. A vibration or "CHECK WORD" status is a *possible* mismatch, not a final judgement of your recitation. A qualified teacher remains the best source of correction.
- Audio and Quran text are provided via [AlQuran.cloud](https://alquran.cloud).

## Structure

```
/
  index.html          Landing page
  text.html / de.html / name.html   Older pages
  hifz-teacher/       Modern PWA app
    index.html
    script.js
    style.css
    sw.js
    manifest.json
```

## Development

Static site — open any HTML file locally or use GitHub Pages. No build step required.

Made with care for the Ummah.
