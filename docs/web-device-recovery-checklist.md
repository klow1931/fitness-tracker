# Web launch: physical backup, restore and offline acceptance

**Status:** Awaiting physical iPhone and Android runs. Browser automation is evidence for app behavior, not for real Safari/Chrome download menus, device storage or Home Screen install behavior.

## Run on both physical devices

Record the date, tester initials, device model, operating-system and browser versions, Loadnote version from **Device & backup**, approved HTTPS URL, browser versus Home Screen surface, and each step's pass/fail. Report only synthetic values and non-sensitive error text; do not attach a real JSON backup. Use a clean test profile/device approved for testing. If you cannot isolate it from real Loadnote data, stop. Do not clear real site data, remove a real app installation or enable broad debugging access.

| Device / browser | Setup to prove |
| --- | --- |
| iPhone, Safari | Record a workout in Safari first. Verify the exported file is visible and nonempty in Files. Add Loadnote from the workout app URL (not its marketing homepage); use the Home Screen icon to check isolation/history and eventual restore. If both surfaces already see the same sample workout, use another clean test profile/device for the empty-history restore case. |
| Android, Chrome | Record a workout in Chrome first. Verify the export in Downloads or Files. Install from the workout app URL and identify the exact browser/profile and installed icon. Chrome and the installed web app may share data: if so, use a different clean Chrome profile/device for the empty-history restore case and do not pretend the shared data was restored. |

## Pass/fail checklist

- [ ] **Save in browser.** Log exactly one synthetic manual workout: Goblet Squat, **22.5 lb × 8 @ RPE 7.5**. Save it, reopen History and verify there is exactly one matching workout. Note the PR count shown; do not assume a particular count.
- [ ] **Export a usable file.** From the first-workout recap, expand **Back up this workout → Export JSON backup** (or use **Device & backup → Export backup**). Confirm the file exists outside Loadnote. Rename or copy this synthetic file so it is not confused with other exports. Keep the source untouched.
- [ ] **Open the clean destination.** Confirm the app is empty. Wait until **Device & backup** says **Offline app files are ready**. If offered, test **Repair offline files** only while online and observe readiness; never clear storage to repair app files.
- [ ] **Check and cancel first.** In the destination choose **Device & backup → Manage data → Check saved backup file**. Verify the fingerprint, one workout, matching PR count and lb display. Then choose **Import JSON backup** and review the proposed changes. Cancel once and confirm the destination still has zero workouts.
- [ ] **Restore deliberately.** Reopen the import review; confirm only in the clean destination. Reopen History and verify exactly one matching session, exact load/reps/RPE, original units and matching PR count. Confirm the source still has one unchanged workout.
- [ ] **Work offline.** From the destination, enable Airplane Mode and ensure Wi-Fi is separately off. Close the destination's card or tab and reopen that same browser or icon without a network. Check History and confirm the exact restored set is still there. Start a distinct synthetic draft, reload, and verify it recovers without creating another History entry.
- [ ] **Reconnect without duplicates.** Restore the connection, reopen and verify the same one saved session with no duplicates. Discard only the synthetic unfinished draft. Keep the test backup until the run is signed off; confirm no actual athlete data was examined or changed.
- [ ] **Verify the support boundary.** Open Support from the app. Confirm it describes actual private/public options without telling users to send backups, credentials, workout history, health details or photos to a public issue.

**Fail the run** for unexpected history counts, units or set values, a missing external file, offline reload failure, a silent replacement/merge, or a duplicate. Leave original data intact and note the exact failing step and UI status. Check that the destination is clean; do not rerun an import against real data.

Automated coverage: `tests/browser/web-data-recovery.spec.js` uses a private loopback origin, a real downloaded JSON file, a second clean browser context, local fingerprint and tamper checks, canceled and confirmed import, and a service-worker reload with no network response. WebKit stops the dedicated loopback origin because simulated offline mode blocks worker responses in that engine. Confirmed WebKit automation is not a physical Safari run.
