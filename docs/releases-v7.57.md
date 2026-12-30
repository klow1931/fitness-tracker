# Loadnote v7.57.0 — Readable decimal loads and draft recovery checks

Unsigned native build 40260. Based on merged v7.56.0, build 40259 (rollback baseline). The earlier v7.55-based candidate was reconciled with the exact v7.56 merge. Both release histories, the new Coach/import history features, and the mobile readability/recovery changes remain intact. Regenerate the asset manifest and rerun exact-head checks before merging.

## Workout entry

- Reduce numeric input side padding on very narrow screens and at the start of the wider set layout. Leave room for decimal values and native number controls at enlarged text sizes. Preserve input height, font size and the existing kg/lb conversion.
- No change to storage, history, progression, Coach behavior or service worker policy. No migration required.

## Regression coverage

- Keep the existing enlarged kg/lb layout checks, including the native-control allowance and exact saved values.
- Include draft write failures, previous performance and early Progress navigation in both mobile review profiles. Simulate a failed primary write, recover a checked decimal pound set, and verify that confirmation creates just one workout with the expected stored kg, reps and RPE.
- Browser emulation is separate from physical phone acceptance. See #344 for validation and release status.
