# HRE reference audio dataset

No audio recordings are committed in this repository.

Before a recording can be used:
1. Confirm the recording is lawfully usable for this research and document its license/permission.
2. Obtain explicit consent from the speaker (and guardian consent where legally required for a minor).
3. Use a pseudonymous speaker ID; never put names, phone numbers, school details or other direct identifiers in the manifest.
4. Have a qualified Qur'an teacher review the target Hafs pronunciation and labels.
5. Store audio in an approved private location. Do not put private audio in public Git history.
6. Keep an access and deletion process. Remove recordings when consent is withdrawn or retention expires.
7. Keep speaker-disjoint evaluation splits. Do not tune on the held-out test speakers.

The JSON Schema in `manifest.schema.json` describes the minimum metadata and segment annotation structure. `manifest.example.json` is fictional placeholder data and does not refer to a real person or recording.

## Annotation policy

- Time boundaries must be measured against the exact audio file.
- A label must describe what a qualified reviewer actually heard, not what the Quran text was expected to contain.
- Preserve uncertainty; do not force an annotator to choose a phoneme when the sound is unclear.
- Record the expected Hafs target separately from the observed pronunciation.
- Keep phonetic notation conventions documented and consistent.
- A second reviewer should adjudicate disputed labels before they enter the evaluation set.

## Evaluation split policy

Assign each speaker to only one of development, validation or held-out test. If a speaker contributes multiple recordings, all their recordings stay in the same split. Prefer recording-session separation as an additional safeguard.


## Adult reciter and teacher-review pilot

Planning materials for the first controlled, adult-only recording pilot:
- `collection/ADULT-RECITER-RECORDING-PROTOCOL.md` — recruitment, recording, metadata, security and intake.
- `collection/ADULT-PARTICIPANT-INFORMATION-AND-CONSENT-TEMPLATE.md` — draft consent template; requires local adult/legal review before use.
- `collection/TEACHER-RECRUITMENT-AND-REVIEWER-PACK.md` — qualification verification, independent review and invitation draft.
- `collection/PILOT-OPERATIONS-CHECKLIST.md` — operational gates and stop conditions.

These are planning documents only. No participants or teachers have been recruited, no consent has been obtained, and no recordings have been collected. First pilot is adults aged 18+ only. Do not store raw audio, identity records, consent forms or credential evidence in Git.
