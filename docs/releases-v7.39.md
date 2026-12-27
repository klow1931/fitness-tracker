# Loadnote v7.39.0 — Clear workout completion and exact saved recap

Version 7.39.0 · unsigned native build 40242.

- One review recording notice explains unsaved status and what is included: manual/edited workouts preserve all reviewed actual entries, while new prescribed sessions save only marked-complete work. Missing effort, excluded target counts, duplicate detection, plan comparisons, edit/undo and failed-save recovery remain intact.
- After persistence succeeds, the recap celebrates the first saved workout and previews actual exercise names, sets, load units and recorded effort. View workout resolves the committed record by ID, opens its exact History details, and does not start or edit another workout. Same-day distinct workouts remain distinct. A partial prescribed first workout is celebrated as saved, not as all targets completed. Next-workout navigation stays secondary; plan/continuity and backup controls remain accessible.
- No changes to the workout schema, storage, serialization or offline processing; no cloud dependency. The existing History route resets view-only filters to reveal the matching record.
- Rollback baseline: v7.38.0, build 40241. Targeted mobile Chromium acceptance and serializer/unit regression tests precede full PR CI; physical device testing remains separate.
