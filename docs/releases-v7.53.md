# Loadnote v7.53.0 — Isolated worksheet border and long-list recognition

Version 7.53.0 · unsigned native build 40256. Rollback baseline: v7.52.0/build 40255.

## Screenshot import

- Detect broad faint perimeter rules on the first or last two rows/columns of a physically located, ink-bearing cell. Isolate the glyphs in a separate raster; never modify the original photo or its audit crop. Allow the existing fully convolutional readers to process up to 720 normalized pixels for longer lists, rather than truncating at the former 320-pixel boundary.
- Only already flagged cells can receive the new isolated proposal. Require corroboration among all three independently trained model families and direct OCR, glyph evidence, or strong agreement with the observed token structure. A damaged comma sequence requires the same digits in two unconstrained reads and a separate glyph sequence. Existing actual notation, units, notes, percentages, effort markers, ranges and decimal structure remain protected. No prescribed sets or workout-history values are inferred.
- The new pass is limited to 100 candidate reads and 35 seconds. Every changed value is a review option alongside the original reading and crop. Blank cells, clipped-row acknowledgement, program/history separation, existing drafts and mandatory review remain unchanged. No network requests or migrations are required.

## Validation

- Three original, privately supplied spreadsheet screenshots: 252/265 exact populated first proposals (95.1%) versus 240/265 (90.6%) on v7.52. Per-image results 92/96, 109/114, 51/55. Twelve gains, zero prior correct cells lost, all thirteen remaining errors individually flagged. One whole-cell alternative and one individual set correction remain available; eleven cells still need some typing (previously 21). All 95 physical exercise rows and 115 genuine blank cells remained aligned; the cropped final row remained gated. Nothing saved, no external requests or page errors. Mobile Chromium only; not physical iPhone acceptance and not a general OCR accuracy claim. Captured fresh browser results recombine exactly under the final guards.
- 180 independently generated synthetic rasters: 55 exact corrections with mixed digit damage, 64 with missing separators, 44 with unanimously damaged readings; no previous correct values lost or wrong replacement in these controls. Explicit note and marker controls abstained. Synthetic-only fixtures; no private screenshot, raw training data or benchmark references committed.
- Unit coverage checks geometry, wider recognition, markers, exact review binding, genuine blanks and prior-correct values. Browser coverage checks actual fixed synthetic pixels and the original alternatives, mandatory review, cancellation and no history/program changes. GitHub native and cross-browser workflows still required before merging.
