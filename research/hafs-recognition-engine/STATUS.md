# HRE prototype status

**Last updated:** 2026-11-28  
**Branch:** `research/hafs-recognition-engine-prototype`

## Current state

The isolated research foundation contains:
- WAV loading, PCM conversion and mono downmixing.
- DC-offset removal and configurable pre-emphasis.
- MFCC-style features and optional delta/delta-delta transforms.
- Optional CMVN, constrained DTW and bounded compute/memory guards.
- Frame-level spectral descriptors and recording-quality diagnostics.
- Transparent evaluation metrics for false corrections, missed errors, precision/recall and abstentions.
- A comparison API that refuses to issue a pronunciation verdict.
- AQQD metadata-only inventory and fail-closed reference approval gate.
- QAB word-timing/segmentation validator; annotation CC BY 4.0 attribution is separated from audio rights.
- Teacher annotation validator requiring two independent qualified Hafs teachers, evidence references, explicit narration, asset traceability and independent qualified adjudication.
- Private-asset provenance validator for rights, consent, use-purpose, verified Hafs and guardian consent for minors.
- Combined intake gate preventing a reviewed label from being used with a mismatched, unlicensed or unconsented audio asset; bounded SHA-256 checks verify the private audio bytes.
- JSON schemas and fictional examples for provenance and teacher annotations.
- Dataset-source decision and Nabr partnership request draft.
- GitHub Actions tests on hosted runners.

## Dataset-source decision

**Best fit for expert-reviewed learner error labels:** seek a small, written research/data partnership with Nabr. Its public research page reports 51,156 recordings, 344 hours, 24 Tajweed annotators and Hafs-licensed Quran specialists using layered phonetic/Tajweed review. However, this is not an open dataset. Nabr's public terms restrict using returned data to train competing systems unless a separate agreement explicitly permits it. No data agreement exists and no data was accessed.

**AQQD:** selected only as a correct-recitation acoustic-diversity candidate. The paper reports 24,183 WAV clips, 309 reciters, 70 Surahs and a CC0 1.0 deposit. The S5 label is broad 'Asim al-Kufi, not proof of individual Hafs narration. Its manual quality review is not phoneme-level learner-error annotation.

**QAB:** selected only for word timing, segmentation and repeat tests. It reports 16 Hafs recordings, 357 minutes and 18,421 reviewed word instances. CC BY 4.0 applies to annotations and metadata; audio is expressly excluded.

**Iqra'Eval:** QuranMB.v2 is relevant to mispronunciation research, but its current public card exposes audio/IDs without a dataset licence or accessible label files. Iqra_Extra_IS26 contains real human mispronunciation examples but is gated and its public description does not establish qualified Hafs teacher review. No gate terms have been accepted and no files accessed.

**Quran Lab:** its public correct-recitation benchmark offers useful false-positive evaluation; error recordings remain private and the dataset uses a no-profit licence.

## What has not happened

- No third-party audio has been downloaded, copied, committed or processed.
- No partner licence or data access agreement has been granted.
- No qualified teacher has reviewed an HRE annotation in this repository.
- No real learner-error corpus exists yet.
- No validated pronunciation detector exists yet.
- No student-facing score, Tajweed assessment or microphone UI exists.
- No live Hifz Teacher integration or production change has occurred.

The code tests use synthetic signals and fictional records. They validate software behaviour only, not real pronunciation accuracy, teacher credentials, legal rights or consent authenticity.

## Next evidence gates

1. Obtain written permission for a limited Nabr or equivalent partner sample, covering exact uses.
2. Verify per-file Hafs 'an 'Asim, source provenance, audio rights and participant consent.
3. Obtain qualified teacher annotations with two independent decisions and independent adjudication.
4. Establish a speaker-disjoint set spanning devices and environments.
5. Run the deterministic engine against the real set and report per-class precision/recall, false-correction rate, missed-error rate and abstention.
6. Do not make accuracy claims until sample size and held-out results support them.

## Release rule

Do not merge into `main`, deploy to live Hifz Teacher, or describe this as an accurate pronunciation detector until the evidence gates are met and the owner explicitly approves integration. Production files remain untouched.
