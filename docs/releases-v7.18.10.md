# Loadnote v7.18.10 — Preserve workout completion evidence for Coach

Version 7.18.10 · unsigned native build 40221.

The workout review/save boundary now preserves a set's explicitly checked
completion marker alongside actual repetitions (or hold seconds), load and RPE.
Previously the draft retained the checkbox but the saved set discarded it,
causing local Coach history to report newly confirmed work as unmarked.

- Free/manual workout entries that were not checked still save, with completion
  unknown; no unchecked set is silently promoted or discarded.
- Prescribed/repeated workouts continue to exclude unperformed targets.
- Editing history restores explicit positive and negative markers, not an
  assumption that all historical sets were checked. A previously incomplete
  set remains incomplete unless explicitly checked; recovered edit drafts retain
  that evidence. Older records without evidence are not retroactively changed.
- Switching checklist preference off keeps existing checked rows intact.
- Review labels show explicitly checked and previously incomplete sets.
  Templates and repeated workouts do not inherit positive completion.

No storage schema migration, OCR changes, network dependency or model download.
Coach uses its existing local saved-history evidence; this patch does not add
arbitrary conversational follow-up routing.

Rollback baseline: v7.18.9.

Validation: full Node test suite, release metadata/asset checks, and focused
unit regression tests for mixed completion, draft recovery, templates and
Coach history. Browser regressions added to the existing desktop/mobile and
WebKit workout-review suite; local browser binaries could not be installed
in this environment. Verify these cases in CI before merge.
