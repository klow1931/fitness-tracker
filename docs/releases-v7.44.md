# Loadnote v7.44.0 — Sharper spreadsheet number reading

Version 7.44.0 · unsigned native build 40247.

- On dense spreadsheet screenshots, reuse the verified physical cell samples for an independent, enlarged single-line OCR pass over populated week cells. No numeric whitelist, imputed sets, normalized punctuation or changes to the existing layout.
- Prefer a well-formed, high-confidence individual reading only as a review proposal; preserve explicit note, duration, rep, effort and unit markers in the previous proposal when a new reading appears to omit them. Any disagreement between enlarged readings remains a blocking review item with the original crop and alternative choices. Blanks stay blank.
- Keep recognition on-device with the bundled OCR engine. Give the extra pass a separate 60-second budget, cap it at 180 populated cells, prioritize disputed or low-confidence cells for larger grids, and retain earlier readings if the extra pass cannot finish.
- Confirmation of actuals, dates, units and omissions remains required. No saving or scheduling occurs before existing import review; no new schema, model or external requests.
- Validation: pure parsing and review regressions, exact synthetic dense grid on browser, and private real-photo benchmark. No personal images or raw training data in the repository. Rollback baseline: v7.43.0/build 40246; physical iPhone testing remains separate.
