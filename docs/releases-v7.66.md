# Loadnote v7.66.0 — Nutrition-aware offline Coach

Version 7.66.0 · unsigned native build 40269.

- Answer personal protein, calorie, carbohydrate, fat, fiber and nutrition-log questions from the saved entries without needing an online model. Show exact date windows, totals on usable days, daily averages, user-entered current targets and nutrient-specific coverage.
- Handle today/yesterday, configured current and previous weeks, and rolling 7/28-day windows. Incomplete, cleared, duplicate, inconsistent and unknown values are excluded from complete-day summaries rather than treated as zero. Explicit partial-day totals remain labeled partial.
- Where requested, put nutrition alongside saved working sets, actual RPE coverage, training-day overlap and reported recovery. No diet diagnosis, causal claim, automatic nutrition goal or program changes. Review history through a read-only navigation action.
- Rollback baseline: v7.65.0 / 40268. No stored schema change. Validate via original synthetic year replay, nutrient-specific missing-data controls, bounded follow-ups, and offline mobile/browser tests.
