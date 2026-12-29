# Loadnote v7.45.0 — Recognize cropped and uneven spreadsheet layouts

Version 7.45.0 · unsigned native build 40248.

- Recognize uneven Week widths relative to the actual table, including a faint/missing outside header rule when at least three aligned, visible Day bands establish that outside edge. Never infer an interior Week boundary.
- Independently reread compact numbered Day headings after recovering the outside edge or clipped tail. Require the first and another corroborating Day label and at least two ordered Week labels; contradicting labels block the read. If any other Day number remains unclear, ask for explicit confirmation.
- Detect a cropped last row from repeated visible horizontal rules and a continuing table boundary. Include only rows with visible closing rules, never create a partial row by rounding the image boundary. Require separate cropped-edge acknowledgement before preview, or let the user retake the image.
- Preserve sparse Week columns and blank future weeks. Ignore faint, spaced single-row ruling remnants only at a sampled cell edge, not interior glyphs or punctuation. Keep existing per-cell OCR alternatives, focused reread, manual dates, actuals, units, omissions, review and no-save guards.
- Uses the existing bundled on-device OCR; no schema changes, remote requests, training-data fixtures or downloaded models. Validation: private three-photo comparison and fixed synthetic uneven/cropped raster; targeted mobile browser, full local tests and release hashes. Physical iPhone testing separate. Rollback: v7.44.0/build 40247.
