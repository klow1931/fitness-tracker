# Loadnote v7.18.8 — Confirm uncertain screenshot readings and actual reps

Version 7.18.8 · unsigned native build 40219.


- When the full image and close-up disagree on an aligned cell, see its position and a crop of the original. Choose a reading or enter a correction before preview. A missing close-up never overwrites an existing reading.
- For eligible completed sets with a visible load but no confirmed reps, enter only the actual reps. Loadnote keeps explicit units and actual RPE and does not create additional sets to match the plan.
- Images and corrections stay on the device. The import still requires a separate confirmation before any training is saved.

The rollback baseline is v7.18.7. Parser tests cover conflicting cells, partial sets, explicit units, blanks and dates. The phone-sized flow uses a synthetic grid with deterministic OCR disagreement; it does not substitute for testing an actual iPhone photo picker or measuring OCR accuracy across real spreadsheets.

If the close-up cannot be aligned, including some clipped Day 1 grids, the preview explicitly reports a full-image-only read and leaves the values unchanged.
