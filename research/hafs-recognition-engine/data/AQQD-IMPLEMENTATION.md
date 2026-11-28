# AQQD selected as the first reference corpus

**Decision:** Use AQQD as the first candidate corpus for HRE's *correct-recitation acoustic-diversity experiments*. Do not treat it as a ready-made Hafs pronunciation-error dataset.

## Why this one

The 2026 *Data in Brief* article reports 24,183 WAV clips from 309 reciters across 70 Surahs, manually checked for reciter identity, Qira'at attribution, pronunciation clarity, segmentation and authenticity. It reports a CC0 1.0 release and a Harvard Dataverse deposit. This combination makes it a better first research candidate than QuranTTS for a project that may later have commercial distribution: QuranTTS v4 is explicitly non-commercial and prohibits use supporting commercial products.

Primary sources:
- Paper: https://pmc.ncbi.nlm.nih.gov/articles/PMC13285623/
- Dataset DOI: https://doi.org/10.7910/DVN/A8GM5Y
- QuranTTS licence comparison: https://huggingface.co/datasets/Quran-Lab/QuranTTS

## Strict limitations

1. The paper reports S5 as the "'Asim al-Kufi" category. This is not sufficient evidence that every S5 recording is specifically the Hafs narration. HRE must retain \`narration_status=unverified\` until source-level evidence confirms Hafs 'an 'Asim.
2. The article reports CC0 for the deposited dataset, but most files were collected from third-party public sources. Before importing any file into a distributed product, preserve the repository's exact licence/readme and source metadata, and obtain legal review or written clarification where provenance is unclear. Public availability is not permission.
3. AQQD's manual quality review is not a phoneme-by-phoneme teacher-labelled learner-error corpus. It contains no suitable gold labels for diagnosing student sound substitutions/omissions.
4. The corpus mixes 23,111 public-source recordings with a 1,072-recording controlled subset from one reciter. Keep these subsets distinguishable in all experiments.
5. Do not download the complete archive into Git or GitHub Actions. The archive is large; use metadata-first inspection and a small, rights-cleared subset in private storage only.
6. Do not use AQQD to claim pronunciation-detection accuracy. It is initially for measuring correct-recitation variation across speakers and sources.

## Implemented integration

\`hre/aqqd.py\` parses the documented filename convention into a metadata-only inventory. It deliberately:
- identifies S5 only as an 'Asim-category candidate;
- never auto-labels S5 as Hafs;
- rejects path-like or malformed filenames;
- offers a fail-closed gate requiring independent confirmation of Hafs 'an 'Asim, rights review and qualified-teacher review;
- never downloads or copies audio.

Example (from the HRE directory):

\`\`\`bash
python -m hre.aqqd /path/to/aqqd-wav-subset --output /private/output/aqqd-inventory.csv
\`\`\`

The CSV contains filenames and pseudonymous reciter IDs only. Keep it and the corresponding audio in approved private storage; do not commit personal or restricted audio.

## Next gates before actual audio evaluation

- Obtain the Dataverse metadata, README and licence record; preserve a dated copy in the private project compliance record.
- Verify the S5 code mapping from the full dataset documentation and confirm the specific riwayah for each selected file.
- Check source/provenance and rights for the selected files.
- Select only a small set of shared passages across multiple reciters.
- Ask qualified Hafs teachers to verify target recitations and annotate a separate set of learner recordings.
- Split by reciter, never by clip, for held-out evaluation.
- Keep any unresolved item out of the approved reference pool.

## Decision status

**Selected for controlled research; not yet cleared for product use.** No AQQD audio has been downloaded, committed, redistributed or used to train/evaluate the pronunciation engine.
