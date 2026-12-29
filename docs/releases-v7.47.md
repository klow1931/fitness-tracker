# Loadnote v7.47.0 — Sharper first-pass weight reading

Version 7.47.0 · unsigned native build 40250.

## What changed
- Retains the standard full-image, enlarged-cell, contrast, individual-cell, and numeric-detail reads. For already isolated likely weight-only cells, an additional unconstrained raw-line OCR view bypasses page-layout heuristics that can confuse small digits. Existing rep, duration, effort, unit, note and blank handling remains unchanged; no new model or remote OCR.
- Raw-line output becomes the initial proposal only when it is a valid whole weight list, preserves comma and decimal structure, and has strong recognition confidence. Moderate confidence is eligible only with pre-existing conflicting readings and lower focused confidence or another matching physical/wide reading. Earlier readings and alternate choices remain visible; any disagreement blocks the review. Consensus is not proof.
- The additional pass is bounded to 120 cells and 35 seconds, prioritizing disagreements. If unavailable, the previous complete reads and review workflow remain available; the app never guesses missing weights or confirms a result automatically.

## Validation
- Real private three-photo mobile Chromium OCR run with the expanded raw-line reader: 95/95 complete exercise rows and 115/115 blank Week cells preserved; clipped final row still gated; zero saved records, browser errors, or external requests.
- Final deterministic decision replay of the exact captured browser OCR outputs after the moderate-confidence safeguard: 147/265 exact first proposals (55.5%, vs 137/265 or 51.7% in merged v7.46), 22 exact whole-cell alternatives and 11 additional cells resolvable through set-by-set choices; 85/265 need any manual text correction vs 102 in v7.46. Two incorrect first proposals had no cell-level warning, unchanged; final comparison against the original is mandatory. These are benchmark results, not a guarantee on other photos.
- Tests verify raw-line scope, confidence and punctuation gating, retained earlier choices, explicit review, no writes, blanks and cropping. All source images and raw training values stay private; synthetic fixtures only in the repository.
- Rollback baseline v7.46.0/build 40249. No persistence/schema migration. Physical iPhone not tested.
