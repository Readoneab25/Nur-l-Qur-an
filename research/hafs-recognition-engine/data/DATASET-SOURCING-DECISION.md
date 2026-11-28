# Dataset sourcing decision and acquisition plan

**Purpose:** obtain lawful Hafs recitation audio, multiple speakers and real recording conditions, with pronunciation-error labels reviewed by qualified Qur'an teachers.

## Decision: prioritize a licensed Nabr research/data partnership; build our own consented teacher-reviewed pilot in parallel

The strongest publicly documented match found for the *quality of human review* is Nabr's own Quran-specific corpus workflow. Its research page describes six separate annotation levels spanning audio usability, recitation flow, written letters, fine phonetic detail, letter attributes and applied Tajweed. Nabr reports 51,156 recordings, 344 hours of labelled audio and 24 Tajweed annotators (12 active over the past year). It describes its annotators as Quran specialists licensed in Hafs. It describes separate layers for recording quality, recitation flow, written letters, phonetic detail, sifat and contextual Tajweed, with external review for uncertain cases. This is much closer to our target than generic Quran audio datasets.

However, this is **not an openly downloadable/licensed corpus**. Nabr's public terms say returned data may not be used to train competing systems unless an agreement explicitly permits it; commercial terms and data handling are to be defined separately. Therefore, our decision is to request a written research/data partnership or a small licensed evaluation export. We must not scrape the product, reverse engineer its protected system, or assume an API subscription grants dataset/training rights.

Public references:
- Nabr research and annotation process: https://nabrquran.ai/en/research
- Nabr terms and data restrictions: https://nabrquran.ai/en/terms
- Nabr contact/demo route: https://nabrquran.ai/en

## Ranked supporting sources

### 1. Nabr — best match for qualified Hafs review; permission required

Strengths: real learner and reciter recordings, varied skill levels, age groups, nationalities and recording conditions; explicit Hafs-licensed specialists; layered labels for phonetic and Tajweed issues; quality-control and disagreement handling.

Limitations: private/proprietary, no public downloadable raw corpus licence. A separate signed agreement must cover the exact files, derived labels, internal evaluation, product use, commercial use (if intended), storage, retention, deletion, and whether any redistribution is allowed. Do not assume rights from API access.

### 2. Iqra'Eval Extra IS26 — real human mispronunciations, but not a proven Hafs-teacher corpus

The current challenge page describes approximately two hours of real human mispronunciations and fields `sentence`, `phoneme_ref`, and `phoneme_mis`. The Hugging Face dataset has 1,330 examples and is gated behind acceptance of access conditions/contact-information sharing. The page describes MSA mispronunciation detection, not Hafs Tajweed assessment, and public material does not establish that every label was reviewed by a qualified Hafs teacher. Use only after a human reviews the access terms and the organisers clarify annotation qualifications, exact riwayah, audio rights, permitted commercial use, and redistribution. No access request or terms acceptance has been made.

### 3. Iqra'Eval QuranMB.v2 — useful research benchmark, not a ready-to-use labelled corpus

The 2025 shared-task page reports 98 verses, 18 speakers and three linguistic annotators checking/correcting phoneme sequences and flagging pronunciation errors. But the currently published QuranMB.v2 Hugging Face card has an empty README, shows only ID/audio columns and does not declare a dataset licence. The 2026 challenge page says only evaluation audio is released; its labels are not publicly exposed in the dataset card. Do not download/use it in product work until the organisers provide the label files and written rights.

### 4. Quran Lab Tajweed Benchmark — strong teacher-reviewed correct-reference evaluation, not a public error-audio corpus

Its public correct set reports 3,910 recordings, 9.2 hours, 22 professional reciters, phoneme references and legal reading variants; mistake recordings remain private and are evaluated by the maintainers. Its NPL-1.2 licence is a no-profit licence. It may help test false-positive behaviour under its terms, but it is not suitable as a permissively licensed commercial dataset or as an open learner-error corpus. Seek a non-profit research collaboration if appropriate.

### 5. QAB — reviewed word alignment only

QAB v1 has 16 recordings, 357 minutes and 18,421 reviewed word instances in Hafs 'an 'Asim. Its annotation metadata is CC BY 4.0, but audio is explicitly excluded. It is useful for word timing, segmentation and repeat-handling tests, not phoneme-level pronunciation error labels.

### 6. AQQD — correct-recitation diversity, not pronunciation-error gold labels

AQQD reports 24,183 WAV clips, 309 reciters and 70 Surahs under CC0 1.0. Its authors manually review identity, Qira'at, clarity, segmentation and authenticity, but do not provide learner phoneme-error labels or alignments. The broad S5 'Asim category must not be treated as proof that an individual clip is Hafs. Use only a small file-level verified subset after preserving provenance/licence evidence.

## Implementation in HRE

- `hre/aqqd.py`: metadata-only AQQD filename inventory; no auto-Hafs inference.
- `hre/qab.py`: validates word timing/segments and keeps annotation CC BY permission separate from audio rights.
- `hre/annotation.py`: requires two independent qualified Hafs teachers for gold labels; phoneticians may assist but cannot replace the two teachers; disagreements need an independent qualified teacher adjudicator and rationale.
- `hre/provenance.py`: fail-closed check for per-asset source, SHA-256, verified riwayah, rights evidence, consent evidence, purpose-specific rights and guardian consent for minor participants.
- `data/TEACHER-ANNOTATION-PROTOCOL.md`: consent, recording, independent review, adjudication, split and metrics protocol.

The validator does not prove a licence or consent is genuine; it checks that an authorised human has recorded the evidence reference and verified status. Actual evidence belongs in restricted storage, never in the public Git repository.

## Required terms for any partner data agreement

Request a small pilot export with:
1. Exact recording/label identifiers and immutable version/hash.
2. Explicit Hafs 'an 'Asim confirmation per recording.
3. Error labels at phoneme/letter and word spans, with timestamps where possible.
4. Annotator role/qualification class, two independent decisions, disagreement status and adjudication history.
5. Rights-holder authority for each audio source and explicit permission for internal research, evaluation and product development; commercial use only if expressly granted.
6. Participant consent covering recording, transcription, annotation, storage, intended uses and retention; guardian consent where participants are minors.
7. Device/channel/environment metadata without direct identifiers.
8. Speaker-disjoint split guidance and confirmation of no train/test leakage.
9. Withdrawal, deletion, retention, breach notification and attribution obligations.
10. Whether the audio and annotations may be redistributed; default to no redistribution unless explicitly granted.

## Our own pilot if partnership data is unavailable

Recruit a small group of consenting adult learners and several qualified Hafs teachers. Record shared short passages on ordinary phones under quiet and realistic room conditions. Obtain two independent teacher reviews for every segment; an independent senior teacher adjudicates disagreements. Keep speaker IDs pseudonymous, identity records separate, and audio private. For minors, require parent/guardian consent and participant assent; do not recruit or collect minors' recordings until a safeguarding and data-protection process is approved.

This pilot can establish a first internal evaluation set, not a representative or production-grade corpus. Split by speaker and report results on unseen speakers/devices.

## Current acquisition status

No third-party audio has been downloaded, copied, committed or processed. No gated dataset access conditions have been accepted. No Nabr partnership or licence has been requested or granted. HRE now has metadata and validation infrastructure only. This is the honest boundary until the data rights holder or participants provide lawful permission and teacher-reviewed labels.
