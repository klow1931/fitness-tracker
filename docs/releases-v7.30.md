# Loadnote v7.30.0 — Flexible spreadsheet training notation

Version 7.30.0 · unsigned native build 40233.

## Behavior
- Accepts common positional headers (Exercise, Sets/Reps, Start Load, Week #1) in pasted grids and screenshot header recognition. Sequential week columns remain required.
- Accepts Day 1 labels and day-only separators; blank Day cells continue the previous clearly labeled contiguous section, with an explicit preview note. Leading blanks, missing labels across separators, invalid days and reordered week headings still require correction.
- For completed history, explicit weight × reps @ effort accepts RPE 1–10, including decimals. Bare weight @ number and percentage or out-of-range effort remain unresolved. Explicit skipped set tokens are counted separately and preserve prescribed set positions.
- For timed holds, a bare number next to explicit durations (or a timed prescription) stays ambiguous. Review the duration rather than prompting for actual weighted reps; valid holds stay in preview. Truly mixed explicit activity types are still rejected.
- Highlight changes between lb and kg or mixed units without converting or guessing the original values. Review still requires explicit dates, default units, omission and import confirmation. v7.29's snapshot safeguards remain intact.

## Validation
- Synthetic importer and mobile browser regression coverage for shorthand, day continuation, sparse OCR anchors, skipped positions, duration correction, and unit-change review.
- Physical iPhone acceptance is separate. Rollback baseline: v7.29.0 / build 40232.
