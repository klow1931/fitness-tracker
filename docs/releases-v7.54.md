# Loadnote v7.54.0 — Dotted ruling, note, unit and notation recognition

Version 7.54.0 · unsigned native build 40257. Rollback baseline: v7.53.0/build 40256.

## Screenshot import

- Detect a dotted or inset worksheet rule only when broadly distributed ink spans the cell width at its perimeter and the neighbouring row is whitespace. Remove the rule from a separate recognition raster, preserving the original photo, crop and all punctuation. The existing three numeric readers corroborate new proposals only in already flagged cells. Bounded 60 reads/14s.
- For an already observed text prefix, require matching direct OCR text and aligned numeric-suffix shape, count and punctuation in two physical views. Evaluate a limited set of whitespace-boundary crops, demanding a unique corroborated numeric suffix and either an exact independent glyph reading or unanimous cropped and full-suffix recognition. Original note text is never reconstructed or expanded. Bounded 18 cells/20s.
- For unit-bearing cells, require a complete previously observed OCR alternative with unchanged unit labels and count. Each numeric value must be individually corroborated in a corresponding physical group while the unit group remains separate. No unit conversion or inferred values. Bounded 20 cells/12s.
- Add an independently initialized offline notation reader (~154 KiB, synthetic-only training script) with explicit letters, percentage signs and timing punctuation. Train 22,000 synthetic lines and select the best checkpoint solely on 1,600 separate synthetic validation lines (best whole-line greedy 67.4% on mixed alphanumeric and difficult renderings). It cross-checks uncertain, already flagged timing or percent glyphs with the three previously bundled numeric models and independent glyph or direct OCR evidence. Preserve genuine percentages, explicit missing sets, units, markers, normally formatted decimals and competing evidence; only a singly observed mismatching percent artifact with strong physical corroboration may be rejected. A timed scheme corroborates notation type, never the set count or duration. Bounded 45 cells/23s.
- New proposals always appear beside the original values and crop for mandatory review; no automatic save, external calls, data migration or changes to stored workouts. A physically clipped note remains flagged, not completed from repetition or a spreadsheet reference.

## Development dependency security

- Updated the lockfile to minimatch 11.0.31 and its compatible transitive requirements to address GHSA-p9q2-3w37-w9wr (build tooling only). The audit gate remains unchanged.

## Validation

- Merged v7.53 reproduced 252/265 exact populated cells (95.1%) over the three original private benchmark photos. Candidate replay recovered all twelve remaining fully visible incorrect cells (264/265 exact, 99.6% overall, 264/264 fully visible cells), with no previous correct value lost; one physically clipped text note remains flagged. The missing portion is not recoverable from those pixels. This is a benchmark on three known photos, not a guarantee about arbitrary future screenshots.
- Independent synthetic controls: 160 dotted/inset rasters recovered 42 mixed-digit, 53 separator and 22 unanimous-corruption proposals; 72 note-suffix rasters recovered 36 each in mixed and unanimous corruption; 55 unit rasters recovered 28 exact mixed-digit alternatives. No previously correct values lost or wrong replacements across these controls. Independent 55 numeric, 55 timed and 55 real-percentage rasters: 37 exact false-percentage and 27 single-outlier recoveries, 4 damaged timing with visible colon corrections; no previously correct values lost or wrong replacements; actual percentage controls abstained even when simulated OCR omitted the percent glyph. No private images, raw training values or reference files are committed.
- Original-row alignment, genuine blank cells, crop review, numeric/notation markers, immutable workout history, prior proposals, cancellation and required review remain covered by unit and browser journeys. Local mobile/desktop Chromium, not a signed native or physical-phone acceptance claim.
