# AQQD selected as the first reference corpus

**Decision:** Use AQQD as the first candidate corpus for HRE's *correct-recitation acoustic-diversity experiments*. Do not treat it as a ready-made Hafs pronunciation-error dataset.

## Why this one

The 2026 *Data in Brief* article reports 24,183 WAV clips from 309 reciters across 70 Surahs. The authors report that all final recordings were manually reviewed for reciter identity, Qira'at labelling, pronunciation clarity, segmentation and authenticity. The article states that the Dataverse dataset is released under CC0 1.0. It also says the source materials were reviewed for copyright status and confirmed as Waqf materials for educational and research use.

Primary sources:
- Paper: https://pmc.ncbi.nlm.nih.gov/articles/PMC13285623/
- Dataset DOI: https://doi.org/10.7910/DVN/A8GM5Y

## Strict limitations

1. The paper's table labels S5 as the broad "'Asim al-Kufi" category (7,571 clips). Although the paper discusses Hafs 'an 'Asim among the represented readings, do not assume every S5 file is specifically Hafs. Confirm the exact riwayah from file-level metadata and source documentation.
2. The paper reports CC0 for the dataset and says source copyright status was reviewed. Before using selected files in a distributed product, preserve the actual Dataverse licence/README and provenance records and resolve any file-level restrictions or inconsistencies. This is a conservative compliance check, not an assertion that the paper's CC0 declaration is invalid.
3. The paper explicitly states that this release has no separate transcripts, phonetic alignments or precomputed acoustic features. Its manual review is a quality/authenticity review, not a phoneme-level teacher-labelled learner-error corpus.
4. The corpus combines 23,111 public-source recordings with a 1,072-recording controlled subset from one reciter. Keep these subsets distinguishable in experiments.
5. The dataset contains 24,183 clips in eleven compressed archive parts. Do not download the full archive into Git or GitHub Actions. Use metadata-first inspection and a small subset in private storage only after rights and source checks.
6. Do not use AQQD to claim pronunciation-detection accuracy. Initially use it to measure correct-recitation acoustic variation across reciters and sources.

## Implemented integration

`hre/aqqd.py` parses the documented filename convention into a metadata-only inventory. It:
- identifies S5 only as an 'Asim-category candidate;
- never auto-labels S5 as Hafs;
- rejects path-like or malformed filenames;
- provides a fail-closed gate requiring explicit Hafs 'an 'Asim confirmation, rights review and teacher review;
- never downloads or copies audio.

Example (from the HRE directory):

```bash
python -m hre.aqqd /path/to/aqqd-wav-subset --output /private/output/aqqd-inventory.csv
```

The CSV contains filenames and pseudonymous reciter IDs only. Keep it and any audio in approved private storage; do not commit student recordings or restricted audio.

## Next gates before audio evaluation

- Obtain and preserve the Dataverse metadata, README, version and licence record.
- Inspect the workbook/documentation for the exact style-to-riwayah mapping.
- Verify source/provenance and rights for each selected file.
- Select shared passages across multiple reciters and retain source-subset identifiers.
- Ask qualified Hafs teachers to verify target recitations and separately annotate consented learner recordings.
- Split by reciter, never by clip, for held-out evaluation.
- Keep unresolved items out of the approved reference pool.

## Decision status

**Selected for controlled research; not yet cleared for product use.** No AQQD audio has been downloaded, committed, redistributed or used to train/evaluate the pronunciation engine.
