# Loadnote v7.46.0 — Numeric screenshot detail review

Version 7.46.0 · unsigned native build 40249.

## What changed
- On verified dense spreadsheet layouts, a bounded extra OCR pass reads short numeric groups in a larger, high-contrast view. It only runs where at least two existing unconstrained reads look numeric, and rejects recognized notes or units. Clearly empty vertical gaps may separate parts of a list; original glyphs and punctuation stay together. An incomplete part is not substituted or filled.
- Additional readings are offered as **Numeric detail** choices, not accepted values. The original proposal, disagreeing readings, explicit duration/rep/effort/unit markers and existing confirmation gates remain intact. Agreement by multiple passes of the same OCR engine is not proof of correctness.
- Review individual sets in a disputed comma-separated list. Choices are restricted to the same physical cell and equal-length, valid numeric lists, so an omitted set cannot shift subsequent set positions. Each field starts with the existing read; choose another observed value or edit only the affected set. Explicit confirmation is required, and any edit clears it. The regular cell correction field now starts with the current proposal rather than an empty field.
- No new model, external OCR service, data write, or automatic import confirmation. Existing blank, crop, date, unit and review gates remain. The additional pass uses a separate 30-second cap and bounded batches, and leaves earlier readings available if exhausted.

## Validation
- The same three private screenshot acceptance tests compared merged v7.45 with the new numeric recognition: 95/95 fully visible rows, 115/115 empty Week cells retained; 137/265 populated first proposals exactly match (unchanged). Correct whole-cell alternatives increase from 11 to 17. Nine further cells can be resolved using explicit, position-matched set choices; 102 cells still need some text correction rather than 117 before. In 35 of those, at least one correct set choice is available. The number of incorrect first proposals without a cell warning decreases from three to two; all values still require final human comparison. These figures are measured on the three benchmark photos, not a guarantee of OCR accuracy or review time.
- No workouts, programs, schedules, external OCR requests, or browser errors in the private benchmark. The clipped last row remains excluded until explicitly acknowledged. No private source images or training values are committed.
- Unit tests verify additional choices never auto-accept or replace notes and preserve explicit markers; cell-level and individual-set review tests verify choices, stale confirmation, exact-cell updates, and no-save behavior. Physical iPhone review remains unverified.
- Rollback baseline: v7.45.0 / build 40248. No persistence/schema migration.
