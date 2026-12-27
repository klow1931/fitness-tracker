# Loadnote v7.32.0 — Actionable offline Coach reviews

Version 7.32.0 · unsigned native build 40235.

## Behavior
- Full Coach and Companion now link a uniquely identified missed or planned session to its exact Calendar date and card. When a proposed date conflicts with other sessions, review the named entries instead of automatically moving or doubling work.
- Short-week and priority replies surface up to three remaining session cards, not an inferred readiness ranking. Ambiguous or absent missed-session matches only offer the Calendar, with clarification.
- For linked completed sessions and saved lift evidence, the Coach opens the exact saved workout in Workout History, selects its original date and expands its exercises. It does not start a logger, edit a workout, fabricate results or alter loads; an unfinished draft is preserved.
- Calendar cards offer the existing Change / reschedule review. Saving is a separate explicit step. Stale action links recheck current identity, date and outcome and refuse to redirect to a different workout. Existing phase, event, health, and explicit-review boundaries remain.
- All navigation stays on device; no separate model download or new network dependency.

## Validation
- Targeted conversation, Calendar continuity and action-touch regressions; mobile-browser journeys for exact Calendar and history navigation, stale links, ambiguity, and unchanged saved records/drafts.
- Physical iPhone testing remains separate.
- Rollback baseline: v7.31.0 / build 40234.
