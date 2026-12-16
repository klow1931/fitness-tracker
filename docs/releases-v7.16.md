# Loadnote v7.16.0 — Spreadsheet screenshot import

Version 7.16.0 · unsigned native build 40209.

In **Import from screenshot**, choose **Spreadsheet screenshot** for a numbered Day layout with Lift, Rep Scheme, Starting Weight and adjacent Week columns. The reader processes a local copy of the image with its OCR word positions, not a flattened stream. Keep all headers in the crop. Check the source grid and edit any misread cells before previewing. A reviewed tab-separated grid in this format can also be pasted in this mode.

Choose weekdays and a default unit; an explicit unit in a cell overrides the default. History requires the Monday of Week 1 and asks whether bare loads used the prescribed reps. Use this date mapping only for blocks that followed the same weekday schedule. A date/reps prescription, checkbox, blank, or substitution is not proof of an actual set. Time-only holds are treated as unweighted, and cardio needs explicit minutes, not a Yes flag. Historical RPE is exported only if the week cell states it. No missing sets are added. Check the flagged omissions and correct the grid to include them before final review.

Program mode imports supported fixed-load entries as targets, preserves the prescription RPE, and does not schedule the draft. Nonstandard notation (e.g. combined movements, drop-set prose, tempo, substitutions or timed strength prescriptions) needs manual review rather than guessing. Existing import, duplicate, and save safeguards are unchanged. No photo upload or persisted OCR input.

Rollback baseline: v7.15.0/build 40208. Tests use synthetic training data; no personal screenshots or values are committed. A physical iPhone is not covered by browser tests.
