# Loadnote v7.26.0 — Simpler onboarding and direct spreadsheet grid import

Version 7.26.0 · unsigned native build 40229.

## Behavior
- First-run Home places three clear starting actions together: log your first workout, build a program, or import training. Optional units, view preference and account remain available below. Existing navigation, Full Home, returning workout history and saved drafts are unchanged.
- A dedicated Paste spreadsheet grid button in the program and completed-workout importers opens the existing week-by-week review directly, with no photo, OCR, or model required.
- Paste mode begins empty, focuses the editable grid, labels the training purpose and confirmation accurately, and retains all date, unit, omission, correction and final-save gates. The import records spreadsheets as spreadsheet history, not as screenshots. Future plans are still reviewed separately before saving or scheduling.
- Existing screenshot and long-format CSV routes remain accessible. Nothing saves automatically; no data migration, network dependency, or changes to stored results.

## Validation
- Browser journeys exercise three onboarding choices, photo-free completed-history review and duplicate detection, future-plan preview, cancellation and unchanged saved data.
- Existing screenshot and onboarding regression checks remain; no physical iPhone installation verified.
- Rollback baseline: v7.25.0 / build 40228.
