# Loadnote v7.23–7.24 — Reliable screenshot corrections and recognition

Version 7.24.0 · unsigned native build 40227. Combines the v7.23 correction fix and v7.24 recognition improvements in one reviewable release.

- Apply all outstanding cell/individual-set/actual-rep corrections in one preview, including edits in different weeks. Validate against the original source cell and apply atomically; conflicting or stale corrections remain uncommitted, with the entered fields intact. Changed preview options preserve unapplied fields. Explicit discard is available. Unreadable or incompatible entries are highlighted, and a separate omission confirmation is required before continuing. Blank and deliberately skipped cells remain blank or skipped.
- Report how many exercise rows the independent close-up recognized, and warn about uncertain alignment or additional nonblank rows. When small-cell recognition is weak, a bounded, higher-contrast second close-up can improve name alignment. Full-image and close-up disagreements remain explicit choices; no automatic corrections or row insertion. If the reader cannot verify an alignment, compare with the source manually. Large adjacent-week changes at comparable rep counts and units are warnings only; no values are changed.
- Offline, on-device only. No model download, new storage schema, or changes to past workouts. Recognition is not guaranteed; source review remains mandatory. Rollback baseline: v7.22.0.

Validation: synthetic importer coverage for simultaneous corrections, stale/invalid edits, omission counts, alternate OCR coverage and large load changes. Browser regression covers editing both correction types across multiple cells, changing options, explicit omission approval and preview without saving.
