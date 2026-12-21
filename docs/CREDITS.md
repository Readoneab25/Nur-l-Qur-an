# Credits and licences (re-check before any paid or store release)

| What | Source | Notes |
| --- | --- | --- |
| Qur'an text, translation | AlQuran.cloud | Free API |
| Recitations | Islamic Network CDN, MP3Quran, archive.org | Each reciter/recording keeps its own rights |
| Prayer times, adhan recordings | AlAdhan.com / Islamic Network | Adhan recordings retain their copyrights; ask permission before bundling or selling |
| Azkar (Arabic) | github.com/nawafalqari/azkar-api | Verify licence |
| Morning/evening azkar with English meaning | github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB (en.json, from Hisn al-Muslim) | Verify licence |
| Ambient recordings | github.com/remvze/moodist (pinned commit 11c0be2) | Code is MIT. Sounds are Pixabay Content License or CC0 per file. Before release, download the files you keep into `hifz-teacher/sounds/` and confirm each file's licence |
| On-device Qur'an model | huggingface.co/iqbalaesthetic/Basira (tarteel-ai/whisper-base-ar-quran) | Check the model licence before commercial use |

## Dua and dhikr English translations
- Adhkar translations are from the Fitrahive dua-dhikr data (MIT licence): https://github.com/fitrahive/dua-dhikr
- Qur'anic duas show the English of the verses they come from: the Saheeh International translation as published in the fawazahmed0 quran-api edition (eng-ummmuhammad). Check the translation's licence terms before a public store release and keep this credit.
- Remaining dhikr translations were written for this app from standard Hisn al-Muslim wording; have a scholar review them before release.

## Offline Quran recognition engine
- Models: `Abdou/quran-asr-small` and `Abdou/quran-asr-tiny` (MIT licence), Zipformer CTC models fine-tuned for Quran recitation. Training data and benchmark credits are on their Hugging Face pages; keep this credit in the app's About screen.
- Runtime: sherpa-onnx (Apache-2.0) by the k2-fsa / Next-gen Kaldi team, with ONNX Runtime (MIT).
