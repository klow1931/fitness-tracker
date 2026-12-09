# Loadnote v7.14.0 — Spreadsheet workout history and program literacy

Version 7.14.0 · unsigned native build 40206.

## Bring completed workouts

Open **Train → Workout history → Import completed workouts**. Choose an Excel (.xlsx), CSV or TSV file, or paste copied Google Sheets cells. This is a one-time local import, not a Google connection or live sync. Excel reads the first worksheet and does not calculate formulas; use a CSV export for a different tab or paste only the intended cells.

Import up to 3,000 rows per file; split bigger exports between whole workouts. Use one row per performed strength set (or one per cardio activity), with **Date, Exercise, Reps, Weight, Unit** and optional **RPE**. Set index controls ordering; give same-day sessions distinct Workout IDs. Use ISO dates or select the explicit date order. An optional Status column can distinguish completed and unperformed rows. Missing effort stays missing. Enter 0 when no external load was used.

The preview shows dates, exercise matches, units, omitted rows and exact duplicates before confirmation. It does not schedule anything or replace existing workouts; it adds completed records and updates derived PRs. Non-identical workouts on a date already present are flagged for review rather than silently merged. Imported sessions carry a Spreadsheet import label. Back up as JSON before any major migration and after reviewing the result.

## Review a future plan

Keep future prescriptions in **Home → Bring my program** (paste or CSV) or **Coach → Programs → Custom Program Studio** (including Excel). Program Studio recognizes more common labels and structured set/rep notation, preserves contextual notes, and requires review when units, percentage bases or compound prescriptions are unresolved. Split top sets and back-offs into separate rows when needed. Saving and scheduling are still separate.

## Ask Coach what a sheet means

Offline Coach can explain set and rep notation, RPE and RIR, AMRAP, top sets, back-offs, training-max vs. one-rep-max percentages, and how linear progression, daily undulating training, wave loading, block periodization and conjugate designs differ. Ask Coach to summarize training over the last 23 weeks, or name your exact saved exercise and ask for its last 23 weeks of history. Date-range reviews count workouts, recorded sets and effort coverage; exact same-rep/same-RPE examples are logged comparisons, not max estimates. These definitions and reviews are read-only; Coach does not infer an unknown load or change a plan or workout from this conversation.

## Release scope

No new service, permissions, tracking, storage origin or database schema change. Previous production baseline: v7.13.0. Physical devices and external Google Sheets sign-in are not part of automated verification.
