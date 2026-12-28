# Loadnote v7.43.0 — Dense spreadsheet cell reading and review

Version 7.43.0 · unsigned native build 40246.


- Recover physical worksheet rows from consistent colored day bands, independently read week headings, and find the table's actual bottom edge rather than counting blank spreadsheet space. Do not use close-ups when a cropped or ambiguous Day 1 cannot be aligned.
- Enlarge the original inked cells in a packed atlas, remove ruling only at physical row edges, and compare a separate contrast reading. Preserve each cell's original coordinates and blank weeks; surface missing reads, materially conflicting numbers/units and low numeric OCR confidence rather than silently accepting them.
- Review eight disputed cells at a time, with the original crop and alternate readings. A focused one-cell reread supplies another candidate without changing the grid until the lifter chooses it. Final explicit inspection, dates, units, actual reps and unresolved-entry approval are still required. No workout, program, schema, online model or saved-data changes.
- Offline OCR is still imperfect on small, compressed spreadsheets; use the original spreadsheet grid where possible. No personal screenshots are included in the repository. Rollback baseline: v7.42.0/build 40245.
