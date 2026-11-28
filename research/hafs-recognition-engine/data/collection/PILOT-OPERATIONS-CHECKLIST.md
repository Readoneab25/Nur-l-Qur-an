# HRE adult reciter and teacher-review pilot — operations checklist

This coordinates two workstreams: (A) consented adult reciter recordings and (B) qualified Hafs teacher review.

## Gate 0 — accountable project setup

- [ ] Name an accountable adult project lead and responsible organisation/controller, if applicable.
- [ ] Have the participant information and consent template reviewed for the applicable jurisdiction.
- [ ] Confirm applicable privacy, data-protection and research-ethics requirements before recruitment.
- [ ] Approve encrypted storage, access controls, backup, retention and deletion.
- [ ] Create restricted access, incident and withdrawal logs.
- [ ] Define exact permitted research purposes; no blanket future-use consent.
- [ ] Confirm budget and written terms for teacher review.
- [ ] Do not recruit or collect audio until all items above are complete.

## Gate 1 — recruit adult participants

- [ ] Adults aged 18+ only for this first pilot.
- [ ] Explain experimental status and voice-identifiability risk.
- [ ] Obtain documented informed consent before recording.
- [ ] Assign random participant, session and asset IDs.
- [ ] Keep identity/contact key separate from audio and annotations.
- [ ] Do not pressure participants or ask them to manufacture recitation errors.
- [ ] Provide a withdrawal contact and explain limits before consent.

## Gate 2 — recruit and verify teachers

- [ ] Identify at least two independent qualified Hafs reviewers.
- [ ] Verify each qualification and relevant review experience independently.
- [ ] Assign reviewer pseudonyms; keep credential evidence restricted.
- [ ] Agree scope, payment, confidentiality, annotation rights and secure handling in writing.
- [ ] Identify a third qualified senior adjudicator before gold-label work.
- [ ] Complete calibration without using held-out evaluation samples.

## Gate 3 — record and ingest

- [ ] Use teacher-selected passages with verified Uthmani text and Hafs narration.
- [ ] Record privately and only with participant agreement.
- [ ] Check no bystander speech or unnecessary personal metadata is present.
- [ ] Preserve original audio.
- [ ] Record broad device and environment categories only.
- [ ] Calculate SHA-256 and verify file integrity.
- [ ] Confirm consent purpose, adult eligibility, narration and provenance.
- [ ] Keep files outside GitHub and public repositories.
- [ ] Mark assets pending; no recording is gold by default.

## Gate 4 — independent annotation

- [ ] Two qualified teachers independently review each candidate.
- [ ] Reviewers cannot see each other's labels or software outputs.
- [ ] Record timestamps, passage, label, rationale, confidence and assessability.
- [ ] Preserve original annotations.
- [ ] Send disagreements to the third qualified reviewer.
- [ ] Keep unresolved/uncertain cases out of the gold set.
- [ ] Verify annotation-to-audio asset IDs and hash linkage.

## Gate 5 — evaluation readiness

- [ ] Split by speaker, not by clip; keep sessions and repeated takes together.
- [ ] Keep a held-out speaker set untouched during tuning.
- [ ] Report reviewer agreement and adjudication rate.
- [ ] Report per-class precision/recall/F1, false-correction rate, missed-error rate and abstention rate.
- [ ] Report results by unseen speaker, device and environment.
- [ ] Include sample counts and uncertainty intervals.
- [ ] Do not publish accuracy claims from the feasibility pilot alone.

## Stop conditions

Pause if consent or rights are unclear, secure storage is unavailable, a participant is pressured, a minor is inadvertently recruited, bystander audio is captured, a qualification cannot be verified, reviewer independence is compromised, or withdrawal cannot be handled.

## Current execution status

All boxes are intentionally unchecked. This repository contains planning templates only. It does not establish that recruitment, consent, recording, teacher verification or annotation has occurred.
