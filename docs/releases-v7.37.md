# Loadnote v7.37.0 — Shared visual language and typography

Version 7.37.0 · unsigned native build 40240.

## What changed
- Establish device-native type roles in the existing offline appearance stylesheet: 26 px equivalent page titles, 20 px headings, 16 px body/actions, 14 px supporting text and compact controls, 13 px navigation. Relative rem units respect enlarged text. Specialist numeric/metric typography and gym entry sizing retain their purpose.
- Apply shared 16 px equivalent card and 12 px control corners; unify heading weights, card spacing, primary/secondary action hierarchy, inputs, section tabs, profile links and Coach prompts across the main app.
- Welcome uses three consistent text sizes for visible copy; the first-workout action has a 16 px bold label and accent treatment while Dismiss is a quieter 14 px action. Replace the emoji-style play glyph with the same outlined workout icon design as Train.
- All five bottom tabs use the same 23 px outlined icons and 13 px labels, including custom color and dark mode states. Existing theme, status and accessible-focus colors are retained. Preserve the v7.36 first-set flow, all actual input controls, local data, and Coach behavior.
- No font downloads, external UI assets, data migrations, or navigation destinations changed.

## Validation
- Browser coverage checks type hierarchy, shared radius and heading roles across core tabs, narrow 320 px enlarged text, custom colors and appearance persistence. The v7.36 390 × 844 first-set acceptance and narrow draft regression are rechecked.
- Node shell, appearance and release checks; CI verifies the full functional and mobile matrix. Physical-device visual/keyboard acceptance remains separate.
- Rollback baseline: merged v7.36.0/build 40239. This candidate is not published to the branded site.
