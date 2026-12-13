# Loadnote v7.15.0 — Import plans and workouts from screenshots

Version 7.15.0 · unsigned native build 40208 · no data migration.

**Bring my program / Custom Program Studio** and **Train → Workout history → Import completed workouts** have an **Import from screenshot** option. Choose one clear PNG or JPEG from Photos or Files. English text recognition runs on the device with bundled Tesseract code and language data; it does not send the image to a server. The original and raw text aren't saved; after review, the existing editor may save corrected plan rows as a local draft. The image reader adds about 7 MB to the app's offline assets.

Compare the text to the original by expanding **View original screenshot**. Fix the numbers, exercise names, and units before proceeding. Clean typed text works best. Use CSV for complex spreadsheet grids or many weeks, and crop long or dense screenshots. For completed strength work, use an actual date followed by one performed set per line (e.g. `Squat 5 reps @ 225 lb RPE 7`) or columns with actual values. A plan uses the existing week/day structure (e.g. `Week 1`, `Monday`, `Squat 3x5 @ 225 lb RPE 7`). OCR is fallible even on recognizable numbers; missing actual effort stays blank. The screenshot is never treated as proof a prescribed set was performed.

Continue to the normal program or workout preview. Plans are not scheduled automatically. Completed workouts are append-only, with existing exact duplicate and same-date checks before saving. Keep a current backup for larger imports. No banner, marketing site, domain, Coach engine or permissions change.

Rollback: v7.14.1 (63617c0). The existing CSV/TSV, Excel and text routes remain available.
