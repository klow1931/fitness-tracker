# Loadnote v7.14.1 — Stable imported-program draft feedback

Version 7.14.1 · unsigned native build 40207 · schema 34.

Program Studio keeps its local-draft privacy disclosure visible while a separate
short status reports pending, saved or recovered edits. The autosave transition
no longer shortens the dialog footer and shifts the correction/pagination target
while a person is clicking it. Draft writes, confirmation, import values and
scheduling behavior use the existing engines and storage unchanged.

The approved v7.14.0 WebKit trace had a missed correction-summary click and passed
on retry. A deterministic clock regression reproduced 21 px target movement at
the 350 ms autosave transition (38 px at 320 px width/enlarged text). Both cases
fail before this fix and pass after it. They also use the real summary/pagination
controls, preserve literal exercise names and exact kg draft values, and verify
that no completed workout, saved program or Calendar session was created.

Local validation and exact-head CI evidence are recorded in tracker #287 and the
linked PR. Chromium/WebKit browser profiles, native builds and emulator checks
are separate from physical-phone acceptance. Online Coach hosting and physical
keyboard/touch/TalkBack/external-share gates remain unverified/resource-blocked.
No LLM download, provider change, new permission, data migration or schema change.

Rollback baseline: approved main `29a486b1e638160646c8d06932498e3033138fa7`,
v7.14.0/build40206. Keep the prior release available until this candidate passes
all required checks, Keith merges it, and guarded publication/live verification
succeed. Never publish this unmerged candidate or distribute native releases.
