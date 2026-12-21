# Loadnote v7.18.7 — Recover Day 1 in cropped spreadsheet screenshots

Version 7.18.7 · unsigned native build 40218.

- Preserves leading exercise rows if the Week header is readable and the first visible day label is Day 2. The user must confirm those rows belong to Day 1 before generating a preview. Other missing or out-of-order day labels still stop extraction rather than shifting dates.
- Offers an inline editor for an individual flagged cell, without rebuilding the surrounding grid or filling blank weeks. A correction creates a fresh preview and clears the review confirmation.
- OCR stays on-device. Training days, load units, performed reps and the final save still require review. No stored workouts or programs change unless the user explicitly saves.

Rollback baseline: v7.18.6. No storage or schema migration is required. Regression tests use synthetic spreadsheets, not private workout images.
