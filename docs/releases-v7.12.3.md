# Loadnote v7.12.3 — Web launch and first workout

Version 7.12.3 · unsigned native build 40203 · schema 34.

- The empty first-run web home gives the workout logger its own primary action, “Log your first workout”. The existing logger can start without a program; the first workout offers a clearly labeled lb/kg choice. Workouts continue through the existing review and save path, including offline storage. Established profiles, in-progress workouts and the native shell keep their existing flow. No training-data migration is needed.
- Privacy and Support now explain the current public web build, optional Coach research, the difference between browser and Home Screen storage, and how to export and check a backup. The public issue tracker remains available for non-sensitive reports; a confidential support address has not been supplied.
- The mobile browser suite exercises the launch homepage and app on separate origins. The fixture retains the actual public app link and the candidate test redirects only that navigation to its isolated test server. It verifies lb and kg first-workout saving and history after reopening on Chromium and WebKit profiles. Browser automation is not physical-device acceptance.

Keep approved main `a0e6da6e4ac1ba7f1705ea90f8b84a1b017fc4ee` (v7.12.2/build 40202) as the rollback baseline. The public workout origin does not change. This is a review candidate; merging, guarded publication and physical phone signoff are separate.

Local candidate validation: release metadata/asset hashes, JavaScript syntax, mobile packaging, native source sync, beta gates and dependency audit passed. The launch test passed for both units in an alternate local Chromium build (desktop and Android-sized) and pinned mobile WebKit. Thirteen focused WebKit onboarding/history regressions passed. GitHub's pinned Chromium suite and native compilation/emulator workflows remain separate checks; no physical phone or branded-domain launch claimed here.
