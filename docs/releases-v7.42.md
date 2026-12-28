# Loadnote v7.42.0 — Final mobile polish and accessibility

Version 7.42.0 · unsigned native build 40245.

- Narrow bottom tabs share space according to their labels at enlarged text sizes without reducing the minimum touch target. Measure the actual navigation and active workout dock height, including safe areas, so floating Coach and workout controls clear them.
- Quick Coach has dialog semantics, contained keyboard focus, Escape/close focus restoration and 44px entry and question targets. Phone opening does not focus the text field or summon the keyboard automatically. When a keyboard shrinks/pans the visual viewport, keep the active conversation, composer and Send visible; temporarily defer secondary controls without discarding the conversation, unsent text or workout. Dismiss the keyboard to restore all controls.
- No training schema, saved history, program, recovery or offline model changes. Existing five tabs, themes, full/quick offline Coach and manual backup remain intact.
- Rollback baseline: v7.41.0, build 40244. Mobile browser regression profiles and simulated keyboard/viewport tests are separate from physical iPhone and Android testing.
