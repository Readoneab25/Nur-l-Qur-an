# Quran Recitation Alignment Benchmark (QAB): metadata-only integration

## Why it is added

The QUD Technologies Quran Recitation Alignment Benchmark v1 provides a valuable complementary source: 16 recordings, 357 minutes, 18,421 word instances, 213 repeat events, explicitly Hafs 'an 'Asim, four recitation styles, and a mix of studio, prayer, teaching, clean and degraded recordings. Its word-level timelines were manually checked by ear after forced alignment, and its segmentation and non-Quran regions were reviewed.

This makes it useful for validating timestamp handling, repeated-word handling, segmentation and word-level alignment evaluation. It does **not** provide phoneme-level pronunciation-error labels or learner pronunciation diagnoses.

Primary references:
- Dataset card: https://huggingface.co/datasets/QUD-Technologies/quran-alignment-benchmark
- Corpus annotation method and gaps: https://github.com/QUD-Technologies/quran-alignment-benchmark/blob/main/docs/CORPUS.md
- Benchmark specification: https://github.com/QUD-Technologies/quran-alignment-benchmark
- Licence: annotations and descriptive metadata CC BY 4.0; audio is explicitly excluded.

## Critical rights distinction

The benchmark's CC BY 4.0 licence covers `truth`, `segments`, descriptive columns and benchmark repository. It does **not** cover the audio recordings. The benchmark page states this explicitly. Therefore:
- We may develop an importer/validator for the CC BY annotation metadata with attribution and version pinning.
- We must not download, copy, redistribute, or process the audio based only on the dataset's CC BY badge.
- Audio may only be used after separate permission/licence is obtained from the actual rights holder.
- The benchmark's word boundaries are reviewed alignment labels, not teacher-reviewed pronunciation correctness labels.

## Implemented

`hre/qab.py` validates a single QAB-style record without audio access:
- requires the v1 Hafs 'an 'Asim declaration;
- validates word/formula token shape;
- checks finite, positive, in-duration timestamps;
- checks audio-time order while allowing legitimate repeated words;
- validates non-Quran spans and reviewed segments;
- exposes a fail-closed reuse gate requiring recorded CC BY attribution and separate audio permission.

Tests cover malformed token IDs, timestamps, out-of-range spans, repeat events, non-monotonic order, missing attribution and the audio permission distinction.

## Known limitations

- The importer does not verify the authenticity of the reciter identity or the dataset maintainer's manual review.
- It validates S:A:W token shape but does not independently cross-check every token against an approved QPC Hafs text edition.
- It does not verify the CC BY attribution string itself; maintain a human-reviewed attribution/versions file.
- It does not treat word-level timing as evidence that a word's articulation, makhraj, sifaat or Tajweed is correct.
- QAB v1 has 16 recordings, with one long recording contributing 36% of its word instances. All voices except a children-repeating classroom capture are trained adult male reciters; there are no solo learner recordings, women, or phone/home captures. This is not a representative student-recitation dataset.

## How it complements AQQD

- **AQQD:** candidate correct-recitation audio diversity set, paper states CC0; file-level Hafs/provenance still needs verification; not error-labelled.
- **QAB:** explicit Hafs word-alignment truth with manually reviewed word boundaries; annotations CC BY 4.0, audio excluded from licence; not error-labelled.
- **HRE teacher corpus:** must be created separately from consented learner recordings with two independent qualified Hafs teacher reviews and adjudication. This remains the only intended source of gold pronunciation-error labels.

No QAB audio or annotation data has been downloaded or committed. Only a metadata validator and documentation are added.
