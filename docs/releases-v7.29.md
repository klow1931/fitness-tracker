# Loadnote v7.29.0 — Safer spreadsheet correction review

Version 7.29.0 · unsigned native build 40232.

## Behavior
- Pending spreadsheet corrections are bound to the exact grid reviewed, including lift order, week columns, destination, dates, training-day order, week start, default unit, and performed-rep confirmation.
- Changing a source row or setting retains pending values but blocks application until the original review is restored or the corrections are explicitly discarded and the new grid is previewed. Equal-weight cells cannot silently receive another exercise's edits.
- All correction buttons use the same atomic apply boundary. Stale cell editors cannot be opened against new rows; undoing an exercise-name review cannot overwrite pending set edits.
- Unchanged reviews still support combined cell/set/rep edits. No workouts or programs are written during preview or correction; the existing explicit import confirmation remains required.

## Validation
- Regression coverage for swapped equal-weight rows, renamed lifts, moved week columns, changed interpretation settings, restored reviews and discarded proposals.
- Mobile-browser tests cover both the individual and batch preview paths, stale editor protection, and unchanged training data. Physical-device acceptance remains separate.
- Rollback baseline: v7.28.0 / build 40231.
