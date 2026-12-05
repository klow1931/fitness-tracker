# Loadnote v7.13.0 — Web beta training loop

Version 7.13.0 · unsigned native build 40205 · existing data schemas and workout-app origin unchanged.

## Review the four launch upgrades

- **Today / Train:** the first usable scheduled lift shows its set target, the prior comparable evidence when available, and a short keep, review, or insufficient-evidence message. It does not raise a load, alter a draft, or change Calendar.
- **Marketing homepage:** the standalone `marketing/` directory has a fictional bench-session demo and points **Try Loadnote** to the existing workout app. It is deliberately not an app service-worker asset or part of the native package; review and deploy it separately to the existing marketing project. The demo does not collect data.
- **Bring my program:** Home leads into the existing reviewed import path. Review the units, exercise labels, and first-week session breakdown before saving; scheduling is still a separate deliberate step. Existing advanced import remains available.
- **Data recovery:** give a new web lifter a clear download path after a successful save and explain how to check a backup and review restore in a separate installation. Use synthetic data during acceptance. A verified private support inbox and physical iPhone/Android checks are separate launch gates; do not claim them complete until exercised.

Rollback baseline: merged v7.12.4, `e3785630939dec9b19e8c04bd05f24355549d509`. No DNS, Cloudflare project, installation origin, or workout records are changed by opening this pull request.
