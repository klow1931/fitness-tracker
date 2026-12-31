# Loadnote v7.59.0 — Actionable offline coaching follow-through

Unsigned native build 40262. Based on merged v7.58.0/build 40261 (rollback baseline).

- Coach now handles bounded natural follow-through after an imported-history or recorded-performance review: what to change next block, why a conclusion was reached, what to record, a shorter takeaway, and questions about another exact lift or previous import. It re-reads corrected saved workouts each turn; it never uses assistant assertions as facts or crosses an unrelated/safety topic.
- Replies lead with a practical next step, preserve the requested movement and import/date scope, show what matched and what is unknown, and link to exact completed workout records. Separate variants remain separate, with named choices for ambiguous movements. Import-only date bounds describe recorded dates, not a verified original program timeline.
- Higher loads without matched actual reps and actual RPE are observations, not proof of strength gained. Keep actual RPE distinct from prescribed RPE; review the current phase and any recovery concern before altering load or volume. No automatic changes, estimated max from missing evidence, or fabricated training details.
- Regression coverage: natural multi-turn dialogue, changed/corrected logs, mixed and missing evidence, exact identity, import switching, protected phases, recovery check-ins, stale-topic and safety resets, read-only state and exact saved-workout navigation. Private isolated replay of three reviewed grids exercised both explicit-reps-only and conditional confirmation paths; no source material committed.
- Refresh Capacitor build-tool dependencies to rimraf 6.1.7 and glob 15.0.20 to resolve newly reported glob advisories. Confirm clean install, audit and native source checks.
- No new hosted model, download, schema, data-write, or deployment policy changes. Physical phone acceptance remains unverified.
