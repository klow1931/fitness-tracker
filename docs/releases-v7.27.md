# Loadnote v7.27.0 — Remember reviewed screenshot exercise names

Version 7.27.0 · unsigned native build 40230.

## Behavior
- When a screenshot has an unfamiliar exercise name, users can optionally select Remember this corrected name on this device. The mapping is stored only when they confirm the grid and continue to import review. Undo, cancel, manual grid edits and new images discard unapplied learning.
- An exact matching OCR label on a future screenshot offers a remembered name alongside the ordinary review choices. Names are never automatically replaced. Conflicting interpretations of the same label within a screenshot are not learned.
- Remembered screenshot names can be inspected and individually forgotten or cleared inside the screenshot spreadsheet importer. The list is bounded, local to the browser or installed Home Screen app, and separate from training backups; no image, load, reps, dates, or scores are stored by this feature. Paste-only imports do not use it.
- Final workout and program review, units, dates, blank cells, omission checks, and duplicate review remain required. No network or separate model.

## Validation
- Exact-match, invalid input, limit, forget and unavailable-storage unit checks; mobile browser regression for opt-in, undo, canceled import, reload, review-only suggestions and forgetting.
- Rollback baseline: v7.26.0 / build 40229.
