# Loadnote v7.18.6 — Workout unit switch and offline Coach draft review

Version 7.18.6 · unsigned native build 40217. Previous release: 7.18.5.

- Train now shows kg and lb controls beside the workout logger, including on phones. Switching converts the displayed draft weights and updates the display preference; it does not rewrite saved workout history.
- Ask offline Coach “Check my entered numbers for Bench Press” to read back draft sets, weight and units, reps or hold duration, and RPE. Coach flags missing or invalid entries without assigning an effort, modifying any value, or claiming you lifted it.
- Ask “Swap Bench Press for Dumbbell Bench Press” to preview a catalog exercise replacement in a blank row of a free workout draft. Confirm explicitly. Coach rechecks the draft before changing it, does not copy weights, and will not relabel entered sets or touch a linked program or saved workout.
- Unit and Coach behavior are covered by Node and mobile-browser regressions. Physical iPhone validation is separate.
