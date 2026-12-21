# Loadnote v7.18.9 — Review uncertain exercise names from screenshots

Version 7.18.9 · unsigned native build 40220.


Exercise names from spreadsheet photos that do not match the exercise list, the lifter's catalog, or a known alias now need review before proceeding. The importer shows the source name crop when available, and nearby names are suggestions only. The lifter can explicitly keep a custom name. The name review does not change weights, reps, dates, or the pasted-grid workflow. OCR and name comparison remain on-device.

Rollback baseline: v7.18.8. Exercise-name comparison tests, release validation, and synthetic phone-sized browser cases cover review and unchanged training values. A screenshot reader can still confuse two legitimate names or digits; continue to check the original.
