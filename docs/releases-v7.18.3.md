# Loadnote v7.18.3 — One training week preference

Version 7.18.3 · unsigned native build 40214. Previous release: 7.18.2.

- Choose any weekday under Training week in Device & backup or above the Calendar. The setting is stored on this device and honors the existing screenshot-import choice.
- Calendar rotates both headings and date cells. A single workout still uses the exact date selected. Nothing moves in workout history or on the schedule.
- New custom programs and standalone supported builders use the chosen weekday to anchor Week 1. Named training days remain the same, and draft dates are visible before saving. Meet-date timelines and frozen handoffs keep their original date rules.
- Grid screenshot imports default to the chosen weekday and continue to require explicit dates for past workouts.

Local checks cover the seven weekday anchors and calendar-date edge cases. The browser regression follows the Calendar choice through workout logging, reload, and the program importer without saving a record.
