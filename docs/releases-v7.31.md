# Loadnote v7.31.0 — Natural offline Coach follow-ups

Version 7.31.0 · unsigned native build 40234.

## Behavior
- Recognizes natural missed-training reports such as "I missed my squat session yesterday" and hypothetical named sessions. Matches saved Calendar dates and labels; unknown or multiple matches require clarification rather than assuming the workout was missed.
- Understands follow-ups like "Can I do it today instead?" and "What about Saturday instead?" after a missed-session topic. Rechecks the saved Calendar and destination each time, including collisions and protected program phases.
- Handles two compatible questions together, such as a missed-session report followed by a proposed day, or a saved lift question followed by a last-set RPE hypothetical.
- Answers "Which workouts should I prioritize?" with remaining reviewed sessions and their roles, preserving reported day availability. It asks for needed context rather than claiming readiness or inventing a ranking.
- Recognizes natural saved-lift phrasing and last-set effort scenarios, keeps actual and hypothetical records separate, and clears context on unrelated or health questions. No schedule, program, workout or target is changed. No new network or model download requirement.

## Validation
- Targeted training-conversation and continuity regressions cover exact date/name context, ambiguous matching, multiple questions, hypothetical last-set RPE, unrelated turns, and immutable training data.
- Mobile-browser coverage exercises full Coach and Companion with networking disabled. Physical iPhone testing remains separate.
- Rollback baseline: v7.30.0 / build 40233.
