# Loadnote v7.22.0 — Weekly spreadsheet import review

Version 7.22.0 · unsigned native build 40225.

Open Review by week in the spreadsheet preview to check included entries, sessions, blank cells, explicit skips and omitted entries. Week numbers stay anchored even for empty weeks. Jump to the first flagged cell in a week and preview again after edits.

Counts describe the parsed grid before saving. Included entries count each accepted set or activity before future program targets are grouped. Blanks and skips are counted by cell. Omitted entries count unparsed comma-separated fragments or all fragments in an incompatible mixed cell. Missing prescriptions are never inferred. An entirely missing OCR row cannot be counted. Check the source before saving.

Regression coverage includes blank weeks, skipped work, mixed activities, compacted targets and a synthetic browser correction flow. Rollback baseline is v7.21.0. No storage migration.
