# Loadnote v7.36.0 — First-set mobile workout logging

Version 7.36.0 · unsigned native build 40239.

## What changed
- In the guided first-session flow, the exercise and set inputs lead the screen. Units stay visible, and workout tips and the optional setup disclosure follow the entry fields. Tips start collapsed and can still be opened, skipped or replayed.
- On a 390 × 844 mobile profile, reps, weight and RPE occupy a single row; the primary Complete set action is present before entry and disabled until the required measure and load are entered. A narrow layout keeps each numeric field in a separate row for enlarged text and decimal loads.
- Reduce duplicate current-exercise display in the guided cockpit when there is no target, previous evidence or scheduled explanation. Keep workout options, rest, Undo, actual-vs-planned comparisons, and save health available.
- Use the existing workout input nodes, completion validation, rest timer, on-device draft checkpoint, and explicit review/save boundary. No changes to workout data structures, programming or Coach dependencies. Full mode retains the established logger.

## Validation
- Mobile regression assertions cover all three fields and the primary action above the navigation bar at 390 × 844; disabled incomplete entry, typed actual RPE, Undo, and explicit review/save. Narrow 320 px enlarged-text coverage checks distinct input rows, tips, draft restore and no history write.
- Existing beginner, rest, workout and offline tests remain in CI. A browser viewport is not a physical phone or virtual-keyboard acceptance test.
- Rollback baseline: merged v7.35.0 (build 40238). The release is not live until merged and separately published/verified on the branded site.
