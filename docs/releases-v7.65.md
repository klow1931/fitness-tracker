# Loadnote v7.65.0 — Return to training with context

Version 7.65.0 · unsigned native build 40268.

- Offline Coach distinguishes a short absence, one, two, three or four-plus weeks away. Reported duration remains separate from the last saved activity and explicitly skipped, unconfirmed and cancelled Calendar outcomes. No missing record becomes a missed workout.
- Review the exact next scheduled session and last like-identity set when available, without turning an old load into a return prescription. Preserve deloads and event timing, surface conflicting logs, overlapping schedules and recovery concerns, and ask about the cause of the break.
- Home and Train flag an observed gap with unresolved or skipped sessions instead of recommending an unchanged load. Draft resumption remains first; no automatic changes, schedule writes or medical clearance.
- Rollback baseline: v7.64.0 / 40267. No stored schema change. Regression coverage includes synthetic interruption lengths, gaps versus skipped outcomes, current Calendar action, protected phases, conflicting records, health and read-only behavior.
