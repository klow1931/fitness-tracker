# Loadnote v7.49.0 — Notation-aware pixel reader

Version 7.49.0 · unsigned native build 40252.

## What changes

The existing offline pixel-zero reader and all OCR views stay in place. A separate, bundled synthetic-glyph classifier recognizes digits, commas, decimals, colons, multiplication, plus, ampersand and related lookalike glyphs. Its bounded variable-length segmentation finds physical glyphs instead of requiring the earlier OCR's number of characters. This can recover strength rep notation, paired loads, and timed holds when the general OCR confuses their symbols.

- A new proposal requires a complete visible-pixel path, strong glyph evidence, and corroborating physical OCR readings; the procedure abstains on weak geometry or confidence. Consensus on well-formed earlier readings is preserved. Explicitly recognized units, percentage, effort, notes and prior operators are protected; no invented sets or missing numbers.
- An explicitly read timed rep scheme, corroborated by two physical views, can support the type of independently observed colon glyphs. It never supplies performed times, repetitions, number of sets or weights. A new comma in a weight list requires corroborating visible numeric word boundaries, including the already supported zero correction.
- Every changed proposal appears as **Pixel symbol read** alongside earlier alternatives and the source crop. The final review gate stays mandatory. Unsupported shorthand is still for explicit review, not automatic completed-workout conversion. Actual blank cells and cropped rows remain protected.
- The new optional local reading pass checks at most 160 eligible physical cells / 20 seconds, yielding between cells; low-confidence or interrupted reads fall back to existing results. The independent model is about 29 KB, generated only from synthetic font glyphs. No separate download, cloud service, personal training values, or data schema change.

## Verification

The optional deterministic development trainer is in `scripts/train-screenshot-symbols.py` (Python, NumPy 2.3.5, Pillow 13.0.0, scikit-learn 1.8.0). Held-out isolated synthetic glyph accuracy was 98.0%; that is not whole-cell or screenshot accuracy. An independent synthetic cell test with new strings across fonts and sizes checked 216 crops: 53 of the simulated corrupted-prior cases corrected, zero correct-prior cases changed in the tested unanimous/conflicting scenarios, and notes remained protected. The fixed synthetic fixtures exercise timer, rep, addition, and mixed notation reading without private data.

Full npm regression and JavaScript syntax tests, seven mobile Chromium browser journeys, release hashes, mobile bundle, unsigned native source and beta gates passed. Native compilation, physical device acceptance and signing remain separate.

42 screenshot-import unit tests cover actual synthetic glyph evidence, no weakened previous zero reader, symbol-only shape checks, timing-type corroboration, percentage/effort and unit protection, exact physical cell binding, blank preservation and mandatory review.

## Private three-photo acceptance benchmark

Fresh mobile Chromium reads against the existing source grids: 70/96, 91/114, 38/55 populated cells exact on the first proposal (199/265, 75.1%, versus 180/265, 67.9%, in v7.48). Nineteen additional exact cells, zero previously exact cells lost. 14 more exact whole-cell alternatives and eight further recoverable by set choices; 44 still need some typing versus 61. One wrong first proposal still lacked an individual flag; human comparison of the whole grid remains mandatory.

All 95 fully visible exercise rows and 115 genuine blank week cells were retained; the cropped tail remains excluded pending acknowledgement. Isolated test sessions recorded no saved workouts, programs or calendar entries, no external requests and no page errors. The final percentage/effort/op-marker guard rejected one preliminary candidate, which is why the final benchmark is 199 rather than 200. The affected second photo was rerun with the final guard; all its week-cell proposals matched the final replay. No physical iPhone testing or universal 75% accuracy claim.

An independent, unmocked synthetic sheet with different layout, font and values returned 23/24 exact populated cells on the clear render (22/24 before the symbol pass), all 16 blanks and ten rows preserved. The 75%-scale JPEG downsample followed the plain-text route instead of a verified spreadsheet grid. That is a layout-detection limitation, not a verified OCR score. Both tests used isolated state; manual review remains mandatory.

## Rollback

v7.48.0 (build 40251). Recognition/review and release metadata only; no saved-data migration. No private screenshots, source-grid values, raw OCR output or history committed.
