# Loadnote v7.48.0 — Independent pixel digit reader

Version 7.48.0 · unsigned native build 40251.

## What changes

Dense screenshot imports retain the existing full-image, two cell-atlas, focused, numeric-detail, and raw-line OCR reads. A small local glyph classifier now provides independent evidence from the original physical cell pixels, particularly where a spreadsheet's slashed zero resembles 8, 6, or 9 after compression. It is not an LLM, external API, or separate model download.

- The classifier uses synthetic font-rendered digits and punctuation, including slashed/dotted zeros and varied blur, compression, fractional position and size. The bundled fixed-point weights are about 28 KB; the optional trainer and exporter are in `scripts/train-screenshot-digits.py`. It does not train or adapt on any lifter's photos, history or values.
- Only apply a proposed 8/6/9→0 change if the glyph alignment fits the original punctuation and digit count, the classifier independently favors zero with strong evidence, and at least two physical OCR readings support a numeric cell. Other digits are unchanged. Reject known notes, duration, effort, reps and unit markers; never repair a missing set/separator or fill a blank.
- Every changed value, even one replacing a number all earlier OCR passes agreed on, remains a mandatory cell review. Earlier readings, the source crop, per-set choices, and the final explicit review gate remain. The reader does not modify any workout, program, backup or training history.
- A bounded run checks up to 160 eligible cells/15 seconds, yielding between cells. It abstains if geometry is unsuitable, and falls back to prior OCR if uncertain or interrupted. No network or additional dependency is needed. Both new local source files are cached with the release.

## Verification

40 screenshot-import unit tests include independent synthetic low-resolution glyph reads, genuine 6/8/9 preservation, punctuation and note guards, physical-cell alignment and mandatory review. Mobile Chromium checks cover the synthetic pixel-only conflict, existing OCR conflicts, set-by-set review, automatic layout, dense and clipped/uneven spreadsheet geometry. Full JavaScript and npm regression tests, offline release hashes, mobile bundle, native source and beta gates pass. No physical iPhone acceptance or signed native build is claimed.

The development-only classifier used NumPy 2.3.5, Pillow 13.0.0 and scikit-learn 1.8.0. Its deterministic generated glyph validation reached about 98% on isolated synthetic characters; this is not spreadsheet-cell accuracy. The final model decoder returns the identical fixed-point weights in browser and Node/VM environments.

## Private three-screenshot acceptance benchmark

Fresh mobile Chromium reads of the three original screenshots, scored against the existing source sheets: 63/96, 79/114, and 38/55 populated cells exactly correct on the first proposal (180/265, 67.9%, versus 147/265, 55.5%, in v7.47). 33 additional exact cells; none of v7.47’s exact cells regressed. 16 more exact values appear as whole-cell alternatives, 8 further cells can be recovered through per-set choices, and 61 need some manual typing (versus 85). 36 pixel-digit proposals were explicitly flagged; 33 were exact. One remaining wrong initial value was not individually flagged, so comparing the entire grid is still mandatory.

All 95 fully visible physical exercise rows and 115 actual blank Week cells remained in place. The clipped last row remained excluded and required acknowledgement. All sessions were isolated; zero workouts, programs or schedules saved, no external network requests or browser errors. The first screenshot was read with the equivalent initial decoder; test confirms all decoded fixed-point weights are byte-for-byte identical after the VM-compatible decoder correction. Synthetic fixtures are independently rendered, not sourced from the user. This is not a 95% result or a guarantee on new or lower-resolution screenshots.

## Rollback

v7.47.0 (build 40250). All changes are to recognition/review, release metadata and test fixtures; no new data schema or saved data migration. No private training image, source grid, raw OCR output or history is committed.
