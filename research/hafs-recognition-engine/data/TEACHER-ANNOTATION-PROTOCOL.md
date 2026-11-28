# Teacher-reviewed Hafs pronunciation annotation protocol

## Purpose
Build a small gold-standard learner pronunciation set. This is separate from AQQD's correct-recitation diversity corpus. A recording is not gold-labelled merely because one annotator marked it.

## Annotation unit
Use the smallest audible segment that can be judged reliably. Record timestamps in seconds and exact Surah/Ayah. Record the linked pseudonymous asset ID, expected text, observed audible realisation, error class (correct, substitution, omission, addition, distortion, duration, nasalization, uncertain or not assessable), confidence, rationale and reviewer pseudonym. Do not guess inaudible sounds or force phonetic transcription outside the reviewer's competence.

A qualified Hafs teacher judges recitation. An Arabic phonetician may assist with detailed acoustic/phonetic description; these roles complement rather than replace each other.

## Independent review
1. Two qualified Hafs teachers independently annotate each candidate without seeing the other's decision. Verify each reviewer's qualification and store a restricted evidence reference; do not publish names, certificates or contact details in the Git repository.
2. Each records agree, disagree or needs_adjudication.
3. Any disagreement remains outside the gold set until a third senior qualified reviewer adjudicates with a written rationale.
4. Preserve original decisions; never overwrite disagreement history.
5. Uncertain and not-assessable examples may be retained for analysis but never treated as confirmed error targets.

## Recording and consent
- Obtain informed consent and document the specific permitted uses before recording.
- For minors, obtain appropriate parent/guardian consent and participant assent.
- Use pseudonymous speaker IDs; store identity/contact records separately with restricted access.
- Record passage, narration, device class, microphone distance category, environment category, sample rate and format.
- Avoid unnecessary personal data and location metadata.
- Provide a withdrawal route and honour withdrawal for future processing/releases where legally and technically feasible.
- Never publish or redistribute audio unless consent and rights explicitly permit it.

## Dataset splits
Split by speaker/reciter, never by clip. Keep repeated takes and sessions for one speaker in the same split. Do not tune against held-out test recordings. Report results separately for unseen speakers, devices and environments.

## Gold-label eligibility
Require verified Hafs 'an 'Asim, documented provenance/licence/consent, assessable segment, two independent agreeing reviews or documented adjudication, and no unresolved uncertainty. The code validator checks structure only: it cannot verify qualifications, actual narration, religious/phonetic correctness, consent authenticity or legal rights.

## Pilot
Start with 10–20 speakers across proficiency levels, shared passages selected by teachers, multiple ordinary phone/microphone types and a held-out speaker group. This is a feasibility pilot, not a statistically representative dataset. Expand only after agreement and recording quality are measured.

## Metrics
Report per-class precision/recall/F1, false-correction rate on teacher-confirmed correct segments, missed-error rate, abstention rate, unseen-speaker/device/environment performance, reviewer agreement, adjudication rate, confidence intervals and sample counts. Never claim validation from a small pilot or issue definite student corrections when evidence is uncertain.
