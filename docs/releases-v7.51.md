# Loadnote v7.51.0 — Corroborated compressed numeric-line recognition

Version 7.51.0 · unsigned native build 40254.

## What changes

A second, separately initialized convolutional sequence model is trained on smaller, blurrier and more compressed synthetic glyph renderings. It shares the bounded local decoder, not the original model weights. Both families must independently support the same complete physical numeric line. Strong disagreement or insufficient corroboration retains the prior proposal; a consensus route compares three contrast renderings from each model, or uses a separate unconstrained OCR or glyph-lattice read. Contrast views are not independent models.

Only unresolved cells with an existing review flag and physical numeric evidence enter the second pass. Earlier accepted whole-line proposals remain unchanged. Explicit units, notes, percentages, effort and visible notation are protected, and no extra sets or values are invented. A changed first proposal becomes a **Refined line read** option alongside every prior reading, requiring the same original-cell review. True blanks and cropped tails remain untouched. The optional extra pass is bounded to 120 eligible cells / 15 seconds, yielding regularly. Both models are bundled with the offline app; no separate download, external calls, data migration or use of personal training history.

## Verification

The optional trainer used only synthetic font rendering: a 20,000-line independently initialized batch (seed 752, 14 epochs) and a fresh 16,000-line refinement batch (seed 753, nine epochs, resumed from the best first checkpoint). Each synthetic batch held out 1,600 lines for model selection. The second batch reached 74.8% exact greedy validation on deliberately difficult rendering; this is not whole-screenshot accuracy. The separate packed model is about 50 KB.

On 531 independently generated synthetic crops, the second pass recovered 92 additional exact unanimous-corruption proposals beyond v7.50, three additional conflicting digit proposals, and four additional missing-separator proposals. One corrupted separator proposal remained wrong after replacement, and zero previously correct values were replaced in any of these tested scenarios. Text-note guards preserved all tested notes. A controlled mobile regression verifies that the new model can propose the true physical value rather than a wrong raw OCR read, retains the prior alternatives, and never saves before review. Forty-nine screenshot unit tests and nine targeted mobile Chromium journeys passed, including both corrected conflict tests rerun with final assertions.

## Build dependency fix

A new tar advisory caused the v7.50 merged main check to fail after the PR checks passed. The existing Capacitor CLI tar override is now pinned to 8.2.3 (instead of 8.0.5), without changing the Capacitor major version or bypassing the audit gate. A clean installed dependency tree and npm audit report zero vulnerabilities at verification time.

## Private three-photo acceptance benchmark

Fresh mobile Chromium reads reproduced **234/265 (88.3%)** exact populated week cells, up from the independently retested merged v7.50 result of 229/265 (86.4%). By photo: 82/96, 102/114 and 50/55. Five additional exact cells, zero previously exact cells lost, and all five refined proposals exact. Four further exact whole-cell alternatives and three further recoverable set-by-set; 24 cells still need some typing (26 in v7.50). All 31 remaining wrong first proposals were individually flagged in these tests. Whole-grid review remains mandatory.

All 95 fully visible physical rows and 115 true blank week cells were preserved; clipped tail acknowledgement remains unchecked. No saved workouts/programs/sessions, external requests or browser errors. The actual browser capture re-combined to exactly the same grid and unchanged v7.50 baseline. The independent clear synthetic spreadsheet remained 24/24 populated exact with all 16 blanks preserved; the more heavily downsampled sheet still took the text route rather than a verified grid. Training and benchmarks do not establish accuracy on arbitrary screenshots, a physical iPhone or signed native builds. Local release hashes, full regression/syntax, mobile bundle and unsigned native source/beta gates were checked; physical-device acceptance is separate.

## Rollback

v7.50.0 (build 40253). Recognition/review and release metadata only; no saved-data migration. No private screenshots, training values, reference grids or raw OCR outputs are committed.
