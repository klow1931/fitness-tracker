# Loadnote v7.25.0 — Offline Coach hypothetical training questions

Version 7.25.0 · unsigned native build 40228.

## Behavior
- Explain what-if questions about fewer reps, missed reps, and higher or lower effort using the named exercise and current corrected saved workouts, without treating hypothetical reps or RPE as recorded facts.
- Retain the named exercise after a recognized hypothetical; the next load question is recomputed from actual saved history instead of carrying the hypothetical into the comparison.
- A why follow-up explains the evidence and its limitations instead of repeating the prior recommendation. Missing or ambiguous movements ask for clarification.
- Conditional questions about repeating a week or missing a training day give review guidance without claiming a session was missed or changing a schedule.
- Offline, read-only and bounded to supported intents. Unrelated, medical, and unsupported requests retain the existing Coach routes. No new model, network request, data schema or automatic program change.

## Validation
- Deterministic saved-training conversation tests include the missed-rep scenario, subsequent increase question, missing/ambiguous movement and RPE, corrected evidence, why follow-up, program scenarios and no-write checks.
- Existing offline phone-sized browser conversation journey covers the scenario and continued exercise context across Coach views. Physical iPhone and native installation are not verified.
- Rollback baseline: v7.24.0 / build 40227. No history migration required.
