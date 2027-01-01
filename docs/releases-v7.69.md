# Loadnote v7.69.0 — Annual multi-lifter validation

Version 7.69.0 · unsigned native build 40272.

- Add a repeatable, deterministic 365-day regression for three fictitious lifters: an initially independent beginner, a strength lifter alternating generated and personally imported plans, and a mixed strength/cardio lifter. Simulated workouts, effort, missed days, recovery and food are scripted observations, not predictions of physiological adaptation. Validate both display units, revisions, plan creation/cancellation, accepted future decisions, independent workouts, partial and absent nutrition, missing actual RPE, quarter-end backup fingerprints and restoration.
- Annual offline Coach reviews now report saved exercise-level cardio activity/minutes and explicit km/mi totals, plus confirmed timed sets/seconds, separately from strength sets, tonnage and comparable effort. An unknown distance unit is excluded, not guessed. Skipped/failed and unchecked timed entries are excluded. No change to program ownership, resolved-session adherence or the athlete's plan.
- For lifters with no verified program blocks, report independently saved activity and confirmed working sets without claiming program adherence. Keep independent workouts separate from verified linked blocks even for mixed training histories.
- Preserve offline, read-only coaching, exact identity, reviewed programming approvals and existing mobile/data-recovery behavior. Rollback baseline: v7.68.0/build 40271. Validate original Astra annual replay, the three new programs, real browser backup restoration and offline interactions. Physical devices and actual physiological outcomes remain separate validation requirements.

## Recorded validation

The original Astra replay and the three new independent synthetic profiles cover 1,460 simulated days, 48 scheduled programs, 496 workout records, 1,712 confirmed strength sets, 49 timed sets, 92 cardio observations (2,711 recorded minutes), and 1,140 nutrition records. The three new profiles independently check 4,380 nutrient-specific daily window calculations and 12 verified quarterly backups. In clean mobile Chromium profiles, all four year-end JSON backups were verified and imported, reopened with the network disabled, reviewed by offline Coach and preserved a new unfinished workout through another offline reload. These checks establish recorded data and app behavior only, not clinical readiness, strength adaptation or physical-device acceptance.

### Final local-day regression

Annual and current-program reviews, daily focus and return review now use the same explicit local-day boundary and absolute knowledge timestamp as Calendar. Evening activity saved after UTC midnight but before local midnight is included on its displayed training date. Later saves remain unknown until their timestamps, and historical callers without a local boundary retain UTC behavior. Verified linked and independent cardio, daily focus, current-week completion, historical cutoff and the New York local-year rollover offline.
