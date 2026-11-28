# Candidate public Quran-recitation dataset

**Candidate:** AQQD — Annotated Quranic Qira'at Dataset  
**Paper:** Smail et al., *Data in Brief* (2026), DOI 10.1016/j.dib.2026.112972  
**Dataset DOI:** https://doi.org/10.7910/DVN/A8GM5Y  
**License stated by the paper:** CC0 1.0 Public Domain

## What the paper reports

- 24,183 WAV recordings.
- 309 reciters.
- 70 selected Surahs.
- Multiple canonical Qira'at represented.
- 44.1 kHz, 16-bit, mono audio.
- Short verse/phrase clips, approximately 6–17 seconds.
- 7,571 files are listed under the 'Asim al-Kufi Qira'at category (S5).
- Recordings were manually checked by the research team for reciter identity, Qira'at label, pronunciation clarity, segmentation and authenticity.
- The paper reports that the dataset is CC0 1.0 and available through Harvard Dataverse.

Primary article: https://pmc.ncbi.nlm.nih.gov/articles/PMC13285623/

## Why it may help this project

AQQD could provide a useful **correct-recitation acoustic diversity set** for investigating how much MFCC and spectral features vary across different reciters, passages and recording sources. It may help test whether a comparison method is merely matching a particular voice.

It is not, by itself, a pronunciation-error dataset. The paper states that this release has no separate transcripts, phonetic alignments or precomputed acoustic features. It therefore cannot directly tell us whether a student mispronounced a specific letter.

## Important limitations and checks before use

1. The paper's S5 category is labelled 'Asim al-Kufi. Do not assume every S5 file is specifically the Hafs narration until the metadata and source labels confirm that.
2. Do not mix Qira'at or riwayat when constructing a target-specific pronunciation reference.
3. The paper covers only 70 Surahs, with uneven passage and Qira'at coverage.
4. It combines public-source recordings with a controlled single-reciter subset; keep these groups separate in analysis.
5. It is a large download. Do not fetch the full dataset into this Git repository or CI runner. Start with a small, documented subset if permitted.
6. Preserve the original metadata and cite the dataset paper. Do not modify or redistribute files without checking the dataset's own repository instructions and the applicable license.
7. Use the dataset for acoustic variability and reference-recitation research only. It does not replace teacher-labelled examples of student pronunciation errors.

## Recommended first use

If the metadata confirms a suitable Hafs subset, select a small group of passages shared across multiple reciters. Keep each reciter entirely within one evaluation split. Use these recordings to measure how much a correct passage's acoustic descriptors vary across speakers.

A separate, consented and teacher-reviewed dataset of correct and incorrect pronunciation examples is still required before the engine can make pronunciation-error claims.
