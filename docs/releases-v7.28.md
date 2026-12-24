# Loadnote v7.28.0 — Calendar-aware missed training and continuity

Version 7.28.0 · unsigned native build 40231.

## Behavior
- Offline Coach understands reported missed workouts and hypothetical interruptions, including a weekday, yesterday, tomorrow or an exact date, as well as repeat-week and limited-training-day questions. It checks the current Calendar record rather than assuming a workout was missed.
- Distinguishes an unresolved past session, an explicitly skipped or cancelled session, a linked saved workout (which may be partial), and upcoming training. If no session or several sessions match, asks for clarification. Reports do not save outcomes.
- Follow-up requests to move a missed session identify existing sessions on the proposed date, warn against compressing demanding sessions, and direct the athlete to the existing reviewed Calendar change flow. "Why?" remains grounded in the athlete's question and current evidence.
- Week reviews use the on-device training-week preference and separate linked, explicitly skipped, cancelled, unconfirmed and remaining sessions. Limited-day guidance prioritizes review, recovery, and spacing over making up all missed sets. Current reviewed program phase, overlapping programs and fixed meet dates limit repeat-week advice.
- No schedule changes, prescriptions, training-history edits, network access or separate model. Existing explicit Calendar confirmation and medical-safety routing remain authoritative.

## Validation
- Unit regressions: past/future weekdays, unresolved and resolved outcomes, ambiguous days, date collisions, Sunday-first week, current corrected state, fixed meet timeline and read-only behavior.
- Mobile Chromium regression covers the full and compact Coach while offline; physical iPhone acceptance not verified.
- Rollback baseline: v7.27.0 / build 40230.
