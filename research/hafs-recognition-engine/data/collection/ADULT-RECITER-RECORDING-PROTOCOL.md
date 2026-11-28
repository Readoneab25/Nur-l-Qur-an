# Adult Hafs reciter recording protocol

**Status:** Pilot protocol; planning only. No recruitment has begun.
**Scope:** Adults aged 18 or older only for the first pilot. Do not collect recordings from minors under this protocol.

## Purpose and limits

Collect a small, consented set of Hafs 'an 'Asim recitations to evaluate audio handling, recording variation and qualified human review. This is not a religious examination, public ranking, or automated judgement of a participant. Do not tell participants that the prototype can reliably detect pronunciation errors.

The initial feasibility target is 10–20 adult speakers. This is not statistically representative and cannot prove accuracy.

## Recruitment and eligibility

- Participation must be voluntary and unrelated to access to teaching, mosque activities, services or benefits.
- A participant must be 18 or older, understand the information sheet and provide informed consent.
- Do not recruit anyone who cannot freely decline or is under direct pressure from the recruiter.
- Do not ask participants to intentionally make mistakes in Qur'anic recitation. Capture natural recitation; teachers may identify naturally occurring differences.
- An accountable adult project lead must approve consent, secure storage, access and withdrawal procedures before recruitment.

## Passage selection

A qualified Hafs teacher selects short passages before recording. Use the same passages across participants where practical, but allow participants to stop or skip any passage. Record canonical Surah and Ayah references. A second qualified reviewer verifies the expected text and narration. Preserve the exact Uthmani text source and version in restricted project documentation.

## Recording setup

1. Choose a quiet, private room where the participant is comfortable.
2. Place the device on a stable surface at a consistent, comfortable distance.
3. Disable unnecessary effects such as noise suppression or voice enhancement where possible; document processing that cannot be disabled.
4. Record one passage per file where practical.
5. Ask the participant to use a natural, comfortable pace and volume.
6. Do not coach, correct or interrupt during a take. If the participant asks to restart, keep only the take they approve.
7. Do not record bystanders. Stop if another person's voice is captured.
8. Offer playback; retain only the take the participant approves.

Suggested format: WAV, mono preferred, PCM 16-bit or 24-bit, 16 kHz or higher. Preserve the original unchanged. If the device produces another format, retain that original and document it; convert only in a controlled processing step.

## Record only necessary metadata

- random pseudonymous speaker, session and asset IDs;
- passage reference and verified narration;
- broad device class and microphone-distance category;
- environment category (quiet indoor / mild background noise / other);
- file format, sample rate, channels and bit depth;
- whether processing or noise suppression was enabled;
- optional participant experience category, only if volunteered and necessary.

Never store real names, phone numbers, email addresses, home addresses, GPS location, account handles or certificates in public metadata or Git.

## Security and privacy

A voice recording can identify its speaker. Treat raw audio and the identity-to-pseudonym key as restricted personal data.

- Store raw audio in encrypted, access-controlled storage outside GitHub and outside the public repository.
- Keep identity/contact records and signed consent separately from audio and annotations.
- Limit raw-audio access to authorised personnel with a genuine need.
- Use encrypted transfer; do not send recordings through public chat groups or publish them.
- Never commit raw audio, consent forms, identity keys, teacher credentials or private evidence to Git.
- Maintain access, withdrawal and deletion logs.
- Do not use recordings for voice identification, advertising, unrelated AI training or any purpose not expressly consented to.
- Do not redistribute or publicly release recordings without separate explicit permission.

## Consent and withdrawal

Obtain documented informed consent before recording. Use the accompanying adult participant information and consent template only after review by an accountable adult project lead and an appropriate local privacy/legal adviser.

Explain that the voice is identifiable; participation is voluntary; qualified humans will review recordings; the prototype is experimental; exact permitted uses, storage, access and retention; and how to withdraw. Explain any limits before consent, including whether irreversibly anonymised aggregate results cannot be removed.

If a participant withdraws, stop future processing and remove identifiable raw files and linkable records where feasible and required by the consent and applicable law. Record the request and action in a restricted log.

## Intake and quality gate

Before annotation:
1. Verify the consent record and exact permitted purpose.
2. Verify adult eligibility under this pilot.
3. Verify narration and passage with a qualified Hafs teacher.
4. Check that the file is complete, audible and uncorrupted.
5. Calculate SHA-256 and record it in the restricted manifest.
6. Check pseudonymous IDs across asset and manifest.
7. Remove incidental bystander speech or reject the file.
8. Mark the asset pending teacher review; it is not gold data by default.

The HRE validator checks structure and file integrity only. A human must verify consent, rights, narration and suitability.

## Stop conditions

Pause collection if consent is unclear, a participant feels pressured, bystander speech is captured, storage security is uncertain, withdrawal cannot be handled, or narration/passage is disputed. Resolve the issue before resuming.

Do not start public recruitment or collect real recordings until an accountable adult lead and approved secure storage and consent process are in place.
