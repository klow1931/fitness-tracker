# Loadnote v7.50.0 — Complete numeric-line recognition

Version 7.50.0 · unsigned native build 40253.

## What changes

A small locally bundled convolutional sequence reader observes an entire physical cell instead of interpreting each digit under the previous OCR's punctuation template. CTC alignment permits repeated digits without assuming a character or set count. The older pixel digit and symbol readers remain unchanged, and the ordinary OCR alternatives are retained.

- The independent model recognizes numeric lines and lightweight training notation from the original cropped cell. Four bounded contrast/sharpening views use the same pixels and the same model; they do not count as independent evidence. A strong whole-line proposal must also be supported by a distinct glyph-lattice reading or an unconstrained physical OCR view. If qualified views disagree, retain the earlier proposal.
- A previous well-formed decimal/comma structure cannot silently change without physically read punctuation evidence; units, notes, percentages and explicit effort/rep/timing markers are protected. Every changed proposal is a **Pixel line read** review option, not a confirmed performed value. Blank cells and the cropped-tail acknowledgement remain protected.
- Repeated text notes with a strict truncated prefix are flagged for original-cell review even when all OCR views agree. The app never completes the word or adds a missing note by inference.
- The new reading pass is bounded to 160 eligible physical cells / 20 seconds, yielding between cells. On interruption or weak evidence, earlier review choices remain. No remote call, separate download, account, personal-data training or data migration.

## Verification

The optional model development trainer is `scripts/train-screenshot-lines.py`. It uses CPU PyTorch 2.16.0, NumPy 2.3.5 and Pillow 13.0.0 to render random numeric sequences only. Two independent synthetic training batches contained 16,000 lines each; each validation set contained 1,600 lines. The second synthetic validation set reached 93.0% whole-line greedy accuracy after refinement. Model selection used synthetic validation only. This number is not accuracy on arbitrary screenshots. The packed runtime model is about 50 KB, with a local JavaScript inference and CTC decoder.

On 351 independently generated synthetic cell crops across fonts and sizes, controlled OCR conflicts yielded 239 correct replacements of corrupted first proposals (261 had a corrupt digit proposal) and zero previously correct conflicts replaced incorrectly. With deliberately missing separators, 306 of 351 were recovered and three remained incorrect replacements. Guessed text notes remained unchanged. All new proposals need human verification. 46 screenshot-import unit tests, eight targeted mobile Chromium journeys, full npm regression/syntax, release hashes, mobile bundle, unsigned native source and beta checks passed. The typed-array contrast fix was verified against identical array pixels and the final three mocked pixel-review journeys. Native compilation, signing and physical-device acceptance are separate. Tests include actual repeated-digit and genuine 8/5 glyphs, typed-array contrast equivalence, units/effort/percentage/blank guards, conflicting evidence, crop warnings, review-option binding and no saves.

## Private three-photo acceptance benchmark

Fresh mobile Chromium reads against the existing source grids: 82/96, 99/114 and 48/55 populated cells exact on the first proposal (229/265, **86.4%**, versus 199/265, 75.1%, in v7.49). Thirty additional exact cells, zero previously exact cells lost. Thirty of the 31 new complete-line proposals were exact; the remaining proposal was wrong but explicitly flagged, and replaced an already-wrong first proposal. Four more exact whole-cell choices and six further recoverable per set; 26 cells still need some typing, versus 44. All 36 remaining wrong first proposals received an individual review flag in this test, including the previously unflagged truncated text note. The entire grid still requires comparison before use.

All 95 fully visible physical rows and 115 genuine blank week cells were retained; the clipped tail stayed excluded pending acknowledgement. Isolated sessions recorded zero saved workouts, programs or scheduled entries, no external requests or browser errors. The final browser retest used the corrected typed-array contrast views; re-combining captured actual readings produced identical week cells. The clear independent synthetic sheet reached 24/24 exact populated cells (23/24 in v7.49), all ten rows and 16 blanks preserved. Its downsampled JPEG still followed the plain-text route, not a verified grid. This is a limitation for future layout work, not a verified accuracy score. No particular physical iPhone result or general 86% accuracy guarantee is claimed.

## Rollback

v7.49.0 (build 40252). Recognition/review and release metadata only; no saved data migration. No private screenshots, training values, reference grids or raw OCR output are committed.
