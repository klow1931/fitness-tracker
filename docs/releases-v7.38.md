# Loadnote v7.38.0 — Focused Home and shared Train navigation

Version 7.38.0 · unsigned native build 40241.

## Behavior
- Home prioritizes today's training action, with Coach and a dedicated returning-user Import training entry below it. New users have one first-workout entry in onboarding; dismissing onboarding reveals Start workout immediately. Both completed-workout and future-program import choices remain available with their own existing safeguards.
- Move Simple/Full Home selection to Profile > Simple Home, preserving the saved setting, both views, failure rollback and access to reports. Keep all five primary tabs and existing Calendar, templates, history, Coach and Profile tools.
- Home and Train use matching Start/Resume labels and a shared guarded action handler. First-week Resume, scheduled Start/review and repeat no longer simulate clicks on another card's DOM controls. Re-read draft state and session identity/revision at the action boundary; a newer, older-date linked, or live-only draft takes precedence over preparing another workout. If a scheduled target changed, review the updated target instead of starting a different session.
- Preserve the user's existing draft, including date, linked session, completed-set evidence and actual effort. Lifecycle review remains a review, not permission to auto-start. Empty-workout and repeat routes never replace an unfinished workout silently. Offline Coach app-help wording reflects the new Profile and Start/Resume paths.
- No changes to workout, prescription, import, or saved-preference schemas. No new dependencies or online requirement.

## Validation
- Browser acceptance exercises Profile view switching and reversible preferences, single onboarding entry, exact scheduled Start, and a yesterday-linked draft with today's different ready session across Home, Train and the first-week handoff; it also removes the Today button to demonstrate first-week route independence and checks the program review gate.
- The existing Home import test covers both completed history and future plan while preserving a saved program draft and unfinished workout draft. Existing logging and Home goal/navigation coverage remain in the mobile/functional checks.
- Targeted Node tests cover the Home UI, view preferences, first-week model, app help, Today state, release and shell. Native and physical-device acceptance remain separate.
- Rollback baseline: merged v7.37.0/build 40240. The branded site is not changed by the PR.
