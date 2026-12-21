# Loadnote

**v7.18.10 · Development build.**

[Spreadsheet training import](docs/releases-v7.14.md): Import completed sets into Workout History or review future work in Program Studio. Offline Coach explains common spreadsheet shorthand without changing records.

[Reliable releases and clear update status v7.7](docs/releases-v7.7.md): Device & backup distinguishes the version in use from a freshly checked live release. Release preparation keeps web/native versions together; Pages verifies every deployed app/offline file against the release manifest.

[Continue a workout v7.6](docs/releases-v7.6.md): After the last entered set, add a blank set or another exercise directly from the workout cockpit. Finish remains the primary action; adding blank fields does not record performed work.

[Beginner training clarity v7.1](docs/releases-v7.1.md): saved starter plans remain available across local/UTC date boundaries. Guided first sessions offer simpler controls, a short save recap, compact Progress and direct access to the saved plan in Coach. Full view and optional training tools remain available.

[Reliable workout draft checkpoints v6.7](docs/releases-v6.7.md): if the primary unfinished-workout save fails but the recovery copy succeeds, Loadnote correctly reports **saved in recovery copy**, retains the newest draft for offline recovery, and offers **Retry draft save** to restore redundancy. Total save failure remains a clear warning.

[Reversible confirmed load fill v6.6](docs/releases-v6.6.md): after using a verified saved load in Train, **Undo load fill** safely restores the blank field while the same unfinished set is untouched. Manual edits, unit changes, completion and navigation invalidate the temporary undo.

[Safe one-tap confirmed load fill v6.5](docs/releases-v6.5.md): when the current working-set load is blank, Train offers **Use confirmed load** beside the corrected-history reference. It copies only the matching saved load in your chosen display unit; reps, effort, completion and programming stay unchanged.

[Last confirmed same-rep history v6.4](docs/releases-v6.4.md): Train shows a compact, read-only **Last confirmed** entry when corrected saved history includes an explicitly completed working set at the reps currently entered; missing/unmarked data stays unknown.

[One-tap gym-floor Coach comparisons v6.3](docs/releases-v6.3.md): once you check a strength set in Train, tap **Compare checked set** to view a read-only, exact-rep comparison against corrected saved history; there are no program, load, or log changes. A matching quick question also appears in Coach.

[Exact-rep checked-set comparisons v6.2](docs/releases-v6.2.md): built-in offline Coach compares a checked, unsaved set with an explicitly completed saved set of the same exercise and rep count, preserving entered weight units, recorded RPE and approval boundaries.

[Live saved exercise context v6.1](docs/releases-v6.1.md): offline Coach can show earlier recorded working sets for the exercise in your open workout, clearly separated from checked unsaved draft entries. No automatic load adjustments.

**Earlier v6.0 in-session set review.**

[Live set reviews v6.0](docs/releases-v6.0.md): deterministic Coach help during a workout — checked draft set readouts, missing RPE prompts, explicit saving boundaries and fast return to Train. No automatic programming or AI-generated logs.

**Earlier v5.9 contextual memory milestone.**

[Contextual approved-memory recall v5.9](docs/releases-v5.9.md): more natural replies about previously approved notes, explicit limitations about chat history, and no automatic memory or training changes.

**Earlier v5.8 approved memory milestone.**

[Approved Coach continuity v5.8](docs/releases-v5.8.md): opt-in, device-local, reviewable notes and next-visit follow-ups with account isolation, edit/delete and separate export. Nothing is learned automatically from chat.

**Earlier v5.7 flexible conversation milestone.**

[Flexible offline Coach conversations](docs/releases-v5.7.md): listening without a forced form, interruptions, corrections, explicit topic resumption and natural endings. Training evidence and approved programming remain authoritative.

**Earlier v5.6 understanding milestone.**

[Coach understanding and broader conversations](docs/releases-v5.6.md): bundled intent classification, connected training concepts, two-question answers, offline reflection, and an explicit online conversation option through a configured server. No LLM download is required for the built-in improvements.

[Supportive conversation v5.1–v5.3](docs/releases-v5.3.md): session-only follow-ups and corrections, optional communication preferences, fresh workout context, and compatible CodeQL result publication.

[Coach capabilities v4.8–v5.0](docs/releases-v5.0.md): Focused request conversations and editable draft explanations; ranked offline references and saved research; exact program follow-through with existing Decisions approval. `npm run eval:coach` runs the versioned 45-scenario benchmark. Optional device checks compare narrow local-model behaviors without athlete data.

[Optional Coach research](docs/releases-v4.7.md): Ask-first public research lookup, explicit automatic/offline modes, dated citations, saveable offline reference excerpts, and optional on-device explanation. No search key or backend deployment is needed for the web feature.

[Local Coach runtime foundation](docs/releases-v4.6.md): Pinned same-origin runtime, background model worker, cancellable loading, bounded replies, network-blocked offline-start test, scoped model removal, and validated review-only tool routing.

[Plan continuity and contextual Coach](docs/releases-v4.5.md): Reviewed starter revisions, persistent plan access, exact rep-range previews, broader beginner questions and plan-specific progression evidence. Swift scan preparation and its one-time repository setup step are documented.

[Offline Coach conversation v4.4 release notes](docs/releases-v4.4.md): evidence-grounded plain-English and detail follow-ups without new training decisions.

**Earlier v4.3 five-phase roadmap milestone.**

[Phases 1–5 audit and long-term Coach follow-through](docs/releases-v4.3.md): consolidate the five existing milestone implementations and complete missing athlete-authored program review routing.

**Earlier v4.2 next-session-context milestone.**

[Next-session context v4.2 release notes](docs/releases-v4.2.md): Home and Train show the current scheduled strength target beside a previous logged set, without modifying the plan.

**Earlier v4.1 evidence-integrity milestone.**

[Evidence integrity v4.1 release notes](docs/releases-v4.1.md): RPE comparisons now require matching planned and logged loads/reps, with explicit unknown-versus-zero safeguards.

**Earlier v4.0 explainable adaptive-loop milestone.**

[Explainable adaptive loop v4.0](docs/releases-v4.0.md): A verified training-evidence explanation after saving, with clear next-step and athlete-approval boundaries.

**Earlier v3.99 logging-speed milestone.**

[Gym-floor speed and Undo v3.99 release notes](docs/releases-v3.99.md): One-tap repeat of a verified completed set, persistent mobile Undo, and accurate unknown-versus-zero load context.

**Earlier v3.98 gym-floor logging milestone.**

[Gym-floor logging v3.98 release notes](docs/releases-v3.98.md): Unified quick-completion load validation, explicit no-RPE logging, zero-load-safe set reuse, and keyboard handling while resting. Measured browser acceptance and physical-device review remain release gates.

**Earlier v3.97 beginner review fixes.**

[Beginner review fixes](docs/releases-v3.97.md): Explicit performed loads, fresh cardio readings, supported duration clarification, saved-plan-to-workout review, equipment-compatible starter defaults, and practical offline beginner help.
[First-week repeat v3.96 release notes](docs/releases-v3.96.md): A returning beginner can reuse the last verified workout as an editable starting point without copying completed sets or RPE into today's history.

**Earlier v3.95 beginner-usability milestone.**
**v3.95.0 · Development build.**
[Beginner usability v3.95 release notes](docs/releases-v3.95.md): After a saved unscheduled workout, the beginner sees the next logging action on a later training day, alongside prior history. The three-choice starter program now explains selected days, projected sessions and invalid selections without saving or scheduling for the user.

**Earlier v3.94 Guided First Week milestone.**
**v3.94.0 · Development build.**
[Guided First Week v3.94 release notes](docs/releases-v3.94.md): The existing Home Today card helps new lifters resume unfinished workouts, locate their next actual scheduled session, and recognize saved training without assuming attendance or advancing a plan.

**Earlier v3.93 starter-program milestone.**
**v3.93.0 · Development build.**
[Beginner Program Builder v3.93 release notes](docs/releases-v3.93.md): A three-question first plan with editable four-week sessions, blank starting loads and separate athlete-approved saving and Calendar scheduling.

**Earlier v3.92 first-workout milestone.**
**v3.92.0 · Development build.**
[Beginner First Workout v3.92 release notes](docs/releases-v3.92.md): One clear workout entry, Simple Home for new users, and contextual logging guidance through review and explicit save.

**Earlier v3.91.1 cleanup.**
**v3.91.1 · Development build.**
[Review fixes](docs/releases-v3.91.1.md): Clear percentage references on movement replacement, clarify ambiguous availability, review days and duration together, and preserve concise two-lift follow-ups.
[Coach v3.91 release notes](docs/releases-v3.91.md): Compare two named competition lifts against each lift's own RPE-aware history; ask about missing data or switch the lift pair without equating raw squat and bench loads.

**Earlier v3.90 evidence-transparency milestone.**  
[Coach v3.90 release notes](docs/releases-v3.90.md): The offline Coach can now answer follow-ups about where multi-part training evidence came from and what saved data is missing or limited, without inventing outcomes.

**Earlier v3.89 concise explanations milestone.**  
[Coach v3.89 release notes](docs/releases-v3.89.md): Short, plain-language, evidence-grounded follow-ups for combined Coach answers. Supports “Give me the short version” and “What's the takeaway?” while keeping original sources and limitations.

**Earlier v3.88 natural clarification milestone.**  
[Coach v3.88 release notes](docs/releases-v3.88.md): Follow up naturally on multi-part training questions with “Just the performance part,” “Focus on the workout,” or “Only bench progress” while preserving athlete-controlled clarifications for ambiguous lifts and dates.

**Earlier v3.87 dialogue milestone.**  
[Coach v3.87 release notes](docs/releases-v3.87.md): Athlete conversation can retain an explicit lift and question type for several short replies, understand deliberate corrections, and navigate between an accepted Decisions explanation and its exact recorded outcome.

**Earlier v3.86 language milestone.**  
[Coach v3.86 release notes](docs/releases-v3.86.md): Natural progress questions, common lifting-word typos and athlete-only follow-up context route to existing, validated evidence. No new programming policy or unapproved change.

**Earlier v3.85 approval-rationale milestone.**  
[Coach v3.85 release notes](docs/releases-v3.85.md): Explain *why* a saved, athlete-approved squat, bench or deadlift adjustment was made using the original frozen phase/meet review; compare against exact follow-up evidence without claiming causation or revising a future workout.

**Earlier v3.84 evidence-coverage milestone.**  
[Coach v3.84 release notes](docs/releases-v3.84.md): The offline Coach explains which approved squat, bench and deadlift adjustment outcomes have verified linked follow-ups and why other comparisons cannot yet be validated, without guessing causes or prescribing changes.

**Earlier v3.83 athlete-choice-history milestone.**  
[Coach v3.83 release notes](docs/releases-v3.83.md): Offline Coach separates confirmed exercise preferences from repeated athlete-authored Calendar swaps. Historical questions respect known-at cutoffs, and observed edits remain suggestions until explicit confirmation. No automatic workout or preference changes.

**Earlier v3.82 program-context milestone.**  
[Coach v3.82 release notes](docs/releases-v3.82.md): The offline Coach connects vetted training principles with the athlete's selected reviewed program and exact Calendar resolutions, separating completed/skipped sessions from unknown attendance. It keeps all programming decisions read-only until athlete approval.

**Earlier v3.81 grounded-context milestone.**  
[Coach v3.81 release notes](docs/releases-v3.81.md): The offline Coach can connect a recent vetted training principle to the athlete's validated saved setup and latest 28-day workout records. It distinguishes missing RPE, unknown setup and incomplete evidence from genuine observations. The personalized explanation is deterministic; optional local AI does not rewrite athlete facts or approve training changes.

**Earlier v3.80 knowledge-continuity milestone.**  
[Coach v3.80 release notes](docs/releases-v3.80.md): Offline curated training knowledge now keeps bounded follow-up topic continuity and answers “What sources support that?” using only references relevant to the most recent eligible educational question. Unrelated user turns reset that topic, and factual training decisions remain governed by existing verified engines.

**Earlier v3.79 fallback-resilience milestone.**  
[Coach v3.79 release notes](docs/releases-v3.79.md): Online Coach failures preserve available local evidence, source links and reviewed actions; experimental on-device model failures fall back to deterministic guidance without changing user consent or contacting the server. Workout data and programming policy are unchanged.

**Earlier v3.78 approved-outcome milestone.**
Personal outcome explanations for approved training changes: [v3.78 release notes](docs/releases-v3.78.md). Ask the offline Coach what happened after your last approved bench, squat or deadlift adjustment. Responses use exact linked training evidence and distinguish observed from unverified follow-up; repeated patterns require adequate observations and never auto-apply a change. No saved training data migration; internal weights remain kg.

**Earlier v3.77 reviewed evidence milestone.**
Coach 2.0 evidence and options update: [v3.77 release notes](docs/releases-v3.77.md). Compound offline Coach answers expose at most three concise source-labeled evidence cards, with missing and inconsistent training signals called out. “Compare my options for next week” distinguishes keeping saved targets from *existing* Decisions review pathways without auto-selecting an adjustment. The athlete's review and approval are still required; no data migration and internal loads remain kg.

**Earlier v3.76 dialogue milestone.**
Coach 2.0 dialogue update: [v3.76 release notes](docs/releases-v3.76.md). Bound short athlete-authored follow-ups can now focus multi-evidence conversations on the named lift or upcoming workout, and ambiguous referents require explicit clarification. All training recommendations remain deterministic, read-only unless separately approved. Schema remains 34; internal training loads remain kg. Previous v3.75 Coach evidence orchestration is preserved.

**Historical v3.73.1 reference.**

Program review corrections: [v3.73.1 release notes](docs/releases-v3.73.1.md). Text/PDF imports stop for unsupported rep/load ranges and percentage prescriptions, retain supported rest and exercise cues, and leave the current draft intact on failure. Coach advances past logged custom sessions; weekly feedback flags even one above-cap set. Program cues survive scheduling and workout draft recovery and display separately from personal notes. Schema remains 34.

Combined athlete-feedback and Android beta update: [v3.73 release notes](docs/releases-v3.73.md). The v3.71–v3.73 milestones ship together as one v3.73 build: completed-week reviews now compare a user's own scheduled program to exactly linked workout evidence, prompt a deliberate review for effort/attendance/athlete-reported recovery concerns, and preserve optional append-only weekly check-ins in backups and account sync. The Offline Coach can explain weekly observations without changing targets. The Android offline beta now checks the synthetic weekly review/backup path; physical-device testing and store approvals remain outstanding. The v3.66 Home Screen update protection is preserved.

Custom program intelligence: [v3.67 release notes](docs/releases-v3.67.md). Program Studio now shows every saved session in a week-by-week import preview, supports duplicate-row editing and jump-to-week navigation, and offers an offline plan check against the athlete's confirmed training days and avoided exercises. Coach can explain this reviewed plan and consented edit reasons without inventing loads, overwriting programs or claiming causal learning. The v3.66 safe-update workflow remains in place.

PWA update recovery: [v3.66 release notes](docs/releases-v3.66.md). A lightweight service-worker installation can reach the waiting-update prompt even when old cached releases occupy storage. On athlete-approved activation it retires only older Loadnote app-shell caches and refreshes offline assets; device-local workouts, backup files, drafts, account data and recovery snapshots are not cleared. Device & backup now offers **Check for updates**, plus a retry if offline assets cannot finish downloading. Safari and Home Screen installs may have separate local data; export and verify a JSON backup before removing either install.

Safer program editing: [v3.65 release notes](docs/releases-v3.65.md). Autosave and Undo protect unfinished Custom Program Studio work on this browser. Edited copies can annotate individual movement changes and optionally share those explanations with Coach. Reviewed copies of scheduled programs can replace **future-only** Calendar sessions after an exact date-by-date confirmation, preserving today, completed workouts and revision history.

Program edit explanations: [v3.64 release notes](docs/releases-v3.64.md). Editing a copy of a saved program now shows an exact reviewable before/after summary and asks why the athlete adjusted it. Coach may discuss the athlete's own explanation only with explicit consent; linked training and original prescriptions remain unchanged. No automatic exercise or loading adjustments are made.

Custom Program Studio: [v3.63 release notes](docs/releases-v3.63.md). In Coach → Programs, athletes can write an exercise-by-exercise plan or import a CSV, TSV, XLSX, text-based PDF, TXT or standalone Loadnote program JSON. A fully editable, paginated preview keeps week/date mapping, explicit load units and unknown values visible before any save. Scheduling uses the existing Calendar prescription model with conflict detection, immutable original targets and linked training evidence. Coach can describe recurring movements and compare exact logged work; it does not train an LLM on personal files or silently rewrite a program. PDF text extraction is best-effort and does not OCR scanned pages. See the release notes for the spreadsheet schema and limitations.

Offline Excel/PDF reader assets are generated into `assets/vendor/` by `npm ci` (or `npm install`) from the pinned dependencies. GitHub Pages runs that step before packaging. They are bundled with the installed web/native app so importing a saved file needs no server upload or live connection.

Athlete Trust & Coaching Intelligence: [v3.62 release notes](docs/releases-v3.62.md). Tools now offers a local, copyable save-health report for testers without exposing training records, plus a read-only checker for saved backup files; saving via fallback storage is identified honestly. Offline Coach follows explicit corrections and asks when training days or workout duration conflict. Progress → Training Review includes a guarded, read-only planned-versus-logged snapshot for 7 or 28 days; the Coach can explain it on request. Actual restore testing and physical-device acceptance remain separate tasks.

Coach & Recovery Reliability: [v3.61 release notes](docs/releases-v3.61.md). Everyday phrases such as “Set my equipment to dumbbells and bench” and “Create a 20-week meet prep three days per week 60 minutes full gym” now route to athlete-reviewed actions. Import preflight checks original exercise names and identities, PR weights, revision payloads, schedules and other saved records, not just counts. The optional first-workout guide walks new users through movements, fresh loads, effort and review without inventing a weight. The [v3.61 real-athlete pilot plan](docs/v3.61-athlete-pilot.md) defines the remaining physical-device and acceptance gates.

Unified Athlete Confidence: [v3.60 release notes](docs/releases-v3.60.md). A read-only migration preflight checks legacy backup record identities, counts, set values, and display units before replacement; stale import previews cannot overwrite newer local work. Coach can propose reviewed equipment, session duration and training priorities, with direct navigation to relevant evidence or the logger. Meet prep now summarizes the entire reviewed timeline, selected days and current Calendar conflicts in one place. [Combined device and athlete acceptance](docs/unified-v3.60-pilot.md) remains mandatory before release.

Coach Clarity & First-Week Experience: [v3.59 release notes](docs/releases-v3.59.md). Coach training summaries now lead with observed work, its limitations and a next step, with detailed evidence expandable. Longer explicit meet-prep requests retain duration and setup through the existing athlete-reviewed event timeline. Chat-proposed weekdays require a version-checked Profile review and separate Save; they never silently persist.

Hardware acceptance and a small athlete pilot remain required before consumer release. See [the first-week pilot checklist](docs/first-week-coach-pilot.md).

Phase 6 data resilience, explicit sync protection and athlete-beta gates: [v3.58 release notes](docs/releases-v3.58.md).

Reliable last-session quick fill: [v3.34 release notes](docs/releases-v3.34.md).

Explainable training decisions: [v3.33 release notes](docs/releases-v3.33.md).

Optional local Coach model preview and explicit GPU-compatible choice: [v3.32 release notes](docs/releases-v3.32.md).

Offline Coach evidence and preference recall: [v3.31 release notes](docs/releases-v3.31.md). Appearance colors and display modes: [v3.30 release notes](docs/releases-v3.30.md). Training quality and coach corrections: [v3.29 release notes](docs/releases-v3.29.md). Offline conversational planning: [v3.28 release notes](docs/releases-v3.28.md). iPhone interface cleanup: [v3.27.1 release notes](docs/releases-v3.27.1.md). Calendar day shortcuts: [v3.27 release notes](docs/releases-v3.27.md). Previous Coach action fix: [v3.26.1 release notes](docs/releases-v3.26.1.md). Guided programming and reversible edits: [v3.26 release notes](docs/releases-v3.26.md). Previous beginner experience: [v3.25 release notes](docs/releases-v3.25.md). Engineering checks do not replace independent coaching review, owner signing or physical-device acceptance.

Android-first beta: [Windows emulator installation and safe updates](docs/android-beta-windows.md). The **Loadnote Android beta** workflow publishes a separate debug-signed `.beta` APK only after offline emulator acceptance. Production release/iOS signing and physical-device acceptance remain separate gates. [Free-first monetization options](docs/monetization-options.md) are proposals only; no ads or billing SDK is installed.

Home, Coach and Decisions share actionable setup steps, saved-session briefings and corrected weekly observations. Athlete intake guides missing setup rather than leaving a disabled control. Exercise discovery and session constraints connect existing reviewed tools. Android/Google Play is the first distribution priority; signed release and physical-device acceptance remain outstanding. See [v3.20 notes](docs/releases-v3.20.md) and the [athlete acceptance plan](docs/athlete-journey-acceptance.md).

An adaptive strength-training log that learns how you train.

## Current experience

Home → Train → Progress → Coach → Profile. Home leads with today's workout or a recoverable draft; Train supports quick load/reps/RPE entry, previous-performance context, rest timing and review-before-save. Today keeps the Start/Resume action above an expandable exercise preview. In-workout controls include copying one prior set without its effort/completion, rest start/pause/extension and direct exercise swaps. Finish keeps the saved result and next action visible, with full evidence in disclosures. See [v3.13 notes](docs/releases-v3.13.md). Secondary nutrition, measurements, photos, Calendar and calculators live under Profile's More tools.

Programming changes are deterministic, explainable and athlete-approved. Logged evidence can support review of future prescriptions; Loadnote does not silently rewrite workouts, infer training maxes or diagnose recovery. Completed training and original reviewed plans remain preserved.

Meet prep has two steps: lift/schedule setup, then event-date review. Loading styles are linear, three-week waves, daily undulating and weekly undulating. Decisions suggestion remains the default in meet setup and currently selects linear or daily undulating from recorded experience and selected light exposures—not a prediction that one style will work best. Weekly undulating alternates volume/intensity weeks, with explicit rep/load targets and a base step per two-week pair. Accumulation/strength/peaking/taper describe phase structure, not additional loading-style options. Peak/taper protections and separate scheduling approval remain intact. See [v3.10 notes](docs/releases-v3.10.md) and the [feature-demo checklist](docs/feature-demo-v3.10.md).

Current schema: **34**. Internal weights are kilograms; kg/lb is a display/input preference. JSON backups carry integrity metadata and replacement imports require review. Program-specific weekly check-ins are saved records in backups and optional account sync; unfinished device-local drafts and photo binaries are not account-sync records. Manual account sync and Online Coach need a configured backend; GitHub Pages alone does not provide them.

Native Android/iOS packages are an unsigned, local-only beta. Compilation is not physical-device acceptance or TestFlight distribution. WebGPU local AI is experimental and its real-device performance/availability is not established. See [mobile acceptance](docs/mobile-acceptance.md), [native acceptance](docs/native-device-acceptance.md) and [store readiness](docs/store-readiness.md).

Coach Companion can run an optional local conversation model using a bounded, freshly read training summary and recent conversation after separate consent. Open Local AI in Companion or coaching references in Decisions to download and test it. Both Coach views share the same session; generated conversation cannot edit training. See [v3.4 release notes](docs/releases-v3.4.md) for privacy, fallback and device limitations.

Athlete intake records training history, reported concerns and activity limits. Reviewed Calendar edits support custom strength/cardio movements, and stable-dose cardio plans use explicit approval. Repeated preference edits can inform future exclusions after confirmation. Intake supports programming constraints and general education; it does not diagnose injuries or prescribe rehabilitation.

## Selected release history

The versioned sections below describe their release at the time. Their schema/build numbers and historical navigation names are not the current application status; use the current experience above, package metadata and newest changelog entry.

v3.1 adds reviewed accessory alternatives, explicit time-budget estimates and direct movement guidance. Equipment and exclusion preferences are saved explicitly on this device; approval revises only an unperformed Calendar session. Primary/technical protocols and original programs remain protected. See [v3.1 release notes](docs/releases-v3.1.md). Schema 31; unsigned build 30100.

## v3.0 — Unified Coaching & Reviewed Future Changes

The daily coaching brief connects actual records, athlete reports, program status and reviewed future options across Decisions, Coach and Companion. Wave loading creates real three-week prescriptions; program cancellation preserves completed training and supports guarded restoration. Optional shorter sessions retain primary work and show exact accessory omissions before approval. See [release notes](docs/releases-v3.0.md), the [synthetic walkthrough](docs/demo-v3.0/README.md), and [competitor gap review](docs/competitor-review-v3.0.md). Schema 31; unsigned build 30000. Native source checks do not establish device acceptance.

## v2.89 — Mobile UX & Accessibility

Contextual workout field names, inline validation feedback, keyboard-accessible section tabs, skip navigation and improved small-screen touch targets. See [release notes](docs/releases-v2.89.md). Training logic and schema v25 unchanged; native accessibility and device acceptance remain unverified.

## v2.88 — Native Release Validation

Cloud Android unsigned release compilation and APK verification, backup/restore and failure regressions, and a physical-device acceptance checklist. See [release notes](docs/releases-v2.88.md), [Android builds](docs/android-cloud-build.md) and [device acceptance](docs/native-device-acceptance.md). Compilation and mocked native bridges do not certify hardware behavior or store readiness.

## v2.87 — Beta Onboarding & Data Safety

Native-local welcome, reviewed browser-to-app restore guidance, a before-reinstall backup checklist and privacy-minimal save diagnostics. Browser account onboarding, schema v25 and training calculations unchanged. See [release notes](docs/releases-v2.87.md).

## v2.86 — Cloud iOS Compilation

GitHub-hosted macOS now compiles the native app for simulator and device SDKs without Apple credentials or code signing. The shared Xcode scheme and compiled-bundle checks catch native errors, missing web/privacy resources and release-version drift. Build logs, toolchain versions and result bundles are retained for review. This compiles the app; it does not launch it, sign it or distribute it. See `docs/ios-cloud-build.md`.

## v2.85 — Native Beta Foundation

Unsigned Android and iOS source projects now package the existing local training app using the development identifier `app.loadnote.mobile`. Native account, cloud, online AI and voice stay disabled. JSON and photo backups use an explicit system share sheet; returning from that sheet is not proof a backup was saved. CSV export remains web-only in this beta.

Run `npm run check:native` to synchronize and validate the packaging boundary. This is not a native compilation or device test. Signing, production identifiers, store target-SDK review and physical-device acceptance remain open. Schema v25 and training calculations are unchanged. See `docs/native-beta.md`.

## v2.84 — Store Readiness Foundation

Home uses the Today card for the primary workout action; the secondary athlete card is a training summary, not a competing launcher. Recoverable drafts, including scheduled drafts from another date, take precedence over a new session. Companion live polling preserves unchanged quick-question controls and their keyboard focus. Train no longer duplicates its empty-workout action.

Release versions and documented packaging commands are synchronized. This release preserves schema v25, internal kg storage and all programming calculations. It does not claim native/store readiness or configure production services. See `docs/store-readiness.md` for the remaining release gates.

## v2.75 — Execution-First Workout Screen

Once a workout contains meaningful training work, Loadnote now shifts the logger into an execution-first state. Setup controls such as date, template loading, session-intent editing, add-exercise controls, clear/save-template controls, and legacy rest controls move behind **Workout options** instead of competing with the active set.

The current exercise stays expanded, completed exercises collapse automatically, and later exercises stay compact until they become current or the athlete opens them. Within the current exercise, the current set receives the strongest visual emphasis while completed and later sets are visually quieter.

The sticky training cockpit becomes the single primary finish/review action during execution. Active rest timing is surfaced directly in the cockpit with countdown, pause/resume, +30 seconds, and stop controls. The mobile gym-floor dock continues to provide current-set/rest access but no longer duplicates the finish action while execution mode is active.

Execution mode is only a presentation layer. Manual workout setup remains unchanged until meaningful work exists, saved-workout editing remains in the full editor, and **Workout options** can reveal the hidden controls without discarding the draft. v2.75 does not change schema v25, workout storage, kg conversion, RPE/e1RM/training-max math, progression, or adaptive programming. See `docs/execution-first-workout.md`.

## v2.74 — Frictionless Training Mode

The active workout now has a compact sticky training cockpit so the athlete can stay oriented without scrolling back through the logger. It shows the current program/session context, exercise and set position, live completed-set progress, elapsed time when a session start was recorded, the current planned target, and the matching set from the previous performance when available.

For the current strength set, **Use target** fills the captured load plus reps/hold duration without copying target RPE into actual RPE. Display-unit load controls provide small and large jumps (1.25/2.5 kg or 2.5/5 lb), while all saved loads continue through the existing display-to-kg conversion path.

Completing the last set of an exercise now produces a lightweight **Up next** transition rather than immediately moving keyboard focus into the next exercise. The athlete can start the next exercise with one tap; within an exercise, existing automatic next-set focus and one-tap RPE completion stay intact.

Today/Resume routes into the focused cockpit, and scheduled workouts keep the existing **Why?** path to approved target context. v2.74 does not change prescriptions, RPE/e1RM/training-max math, adaptive decisions, progression rules, or schema v25. See `docs/frictionless-training-mode.md`.

## v2.73 — History & Data Reliability Polish

Workout History is now easier to use as a trustworthy training record. Search covers exercises, notes, session roles, and goals; filters can narrow by date, source, record status, and sort order; and each saved session shows whether it came from Calendar, a manual plan, a repeated workout, or manual logging.

Loadnote now surfaces exact same-day/content duplicate candidates as review aids without deleting or merging anything automatically. The workout review also warns before saving an exact duplicate while still allowing an intentional second session.

JSON restore now uses a structured in-app review instead of a long confirmation message. Before replacement, the athlete can see backup-fingerprint status, training-data health, record-link health, and collection-by-collection changes. Existing local data remains untouched until **Replace current data** is chosen, and a recovery snapshot is still created before replacement.

History also exposes current review flags, duplicate groups, and the last locally recorded JSON-backup date. v2.73 remains schema v25 and does not change training calculations, program progression, adaptive policy, or internal kg storage. See `docs/history-data-reliability.md`.

## v2.72 — Progress That Explains Training

Progress now starts with a compact evidence story instead of a dense analytics page. The athlete can move between **Overview**, **Strength**, **Adherence**, and **Program history** while keeping the underlying workout and scheduling records read-only.

Strength stories use the existing RPE-aware demonstrated-capacity evidence rules, keep variations separate, require repeated evidence before showing direction, and compare the median daily capacity evidence from the start of the selected 8/12/24-week window with the most recent four weeks. Confirmed competition lifts are featured first, while any logged rep-based strength exercise can be explored directly. Adherence continues to use completed / (completed + explicitly skipped), so unresolved and cancelled sessions are not silently treated as failures.

Accepted weekly/phase programming decisions are shown on the same Progress surface as later performance evidence. Loadnote reports what was changed or kept and reuses the stored review explanation, but does not claim that a programming decision caused a later performance result.

v2.72 does not add a readiness score, change program logic, modify RPE/e1RM/training-max calculations, alter kg storage, or change schema v25. See `docs/progress-story.md`.

## v2.71 — Adaptive Handoff & Change Transparency

v2.71 closes the visible training loop after a workout is saved. Loadnote now distinguishes between a next workout that is **unchanged**, a review window that is **available**, and a next workout that was **updated by an athlete-approved review**.

The post-workout handoff reports planned sets represented, exact load/rep matches, paired target-versus-actual RPE evidence, and the current next-workout status. Accepted programming changes show a stored before/after prescription and reuse the existing adaptation explanation so the athlete can see what changed, why, and which evidence supported the reviewed decision.

Loadnote still does not silently revise training from a single workout. Weekly and phase changes continue through the existing deterministic review gates and require athlete approval. v2.71 adds visibility and routing around those systems; it does not change progression thresholds, RPE/e1RM logic, training-max rules, kg storage, meet-cycle policy, or schema v25.

## v2.70 — Gym-Floor Training Experience

v2.70 tightens the primary consumer loop: **see today’s workout → inspect it → train → move through sets → save → know what comes next**.

- Today now shows estimated session time for reviewed program workouts and opens the exact planned workout without routing through Calendar.
- The program viewer can deep-link directly to a workout, opening its week and prescription automatically.
- The mobile gym-floor dock now shows live set/exercise progress and changes to **Review** when all entered work is checked complete.
- Blank working sets can copy load plus reps/hold duration from the immediately prior set without copying RPE or completion state.
- The in-workout progress line identifies the next exercise/set instead of only reporting counts.
- The post-workout recap now shows a concise plan-vs-actual execution summary and provides **Done** / **View next workout** actions.
- No training-policy, data-schema, RPE, e1RM, training-max, scheduling, or weight-storage rules changed. Schema remains v25.

## v2.69.2 — Program Workout Viewer & Calendar Integration

The reviewed program is now directly inspectable instead of being visible only as a lifecycle status card or a list of Calendar revisions. **Current Program → View workouts** opens the full week-by-week plan, with exercises, scheduled sets/reps/load, target RPE, training-max context and the stored prescription purpose where that context exists.

Calendar now shows scheduled program workouts on their dates before they are performed. Selecting a future date shows the same current prescription used by the program viewer. Loadnote still treats the Calendar revision as the authoritative prescription and uses the immutable reviewed phase/meet-cycle source only to enrich it with training-max, role, format and purpose context, avoiding a duplicate program copy.

Meet event weeks remain visible even when they contain no ordinary workout, completed workouts stay linked to their original prescription, and starting a scheduled workout keeps the existing same-day/reschedule guardrail. Schema v25 and training policies are unchanged.

## v2.69 — Decisions-Driven Program Planning

Meet prep is now date-first. The athlete supplies the reviewed start week and event; **Decisions calculates the available prep length and default accumulation → strength → peak → taper structure**. A separate total-week input no longer has to agree with the meet date.

The automatic allocation reuses frozen transition/block objectives when available, then starting-prescription evidence and recent consistency, before falling back to the existing conservative base split. The complete result still passes through the v2.67 whole-program quality gate and requires athlete approval before scheduling. Advanced users can override phase lengths, but the override must still fit the date-derived timeline and is stored distinctly from a Decisions-calculated structure.

New meet cycles freeze the planning decision, explanation and fingerprints for the v2.66 Cycle Journal/audit. Existing cycles remain valid. See `docs/program-planning-decision.md`.

## v2.68 — Programming Workspace Simplification

Coach → Programming now starts with one **Program planner** instead of presenting the four-week builder, programming profile and phase designer as competing primary choices. Loadnote uses the saved training setup to route the athlete to one next action: setup, a quick return/re-entry block, the main Program designer, guided meet prep, an already reviewed cycle, the current program or existing-program adoption. The underlying program engines remain reviewed and deterministic.

The former phase-based builder is presented as the main **Program designer**. The older four-week template remains available but is explicitly labeled **Quick 4-week return/base block** and lives with the other alternate tools in a collapsed section. For meet preparation, the main designer can flow directly from reviewed lift setup into the full Meet timeline.

v2.68 also removes avoidable profile/date friction. The optional profile event date is a default rather than an exact-match requirement; a reviewed meet cycle may use another valid event date with a warning. Phase lift setup is no longer blocked merely because its standalone sequence overlaps that profile date. Soft profile edits such as notes or the event-date default no longer invalidate a compatible reviewed plan at scheduling time, while real hard constraints—days, session time, equipment, avoided exercises and exercise-role identities—remain enforced.

Program weeks remain Monday-based for compatibility, but a non-Monday start selected in the UI is moved to the next Monday instead of being rejected. Schema v25 and all v2.64–v2.67 training/decision policies remain unchanged. See `docs/programming-workspace.md`.

## v2.67 — Program Simulation & Pre-Cycle Quality Gate

Before a meet-preparation cycle can be approved, Loadnote now evaluates the entire generated program as one structure rather than asking the athlete to infer quality from individual sessions. The deterministic gate checks event alignment, session feasibility, load/RPE bounds, week-to-week continuity, phase transitions, late-cycle competition specificity, taper reduction, hard squat/deadlift spacing and extended-phase holds.

The result is **Pass**, **Review**, or **Blocking** — not a numerical program score. Review findings are prompts for athlete inspection and never silently alter the program; blocking findings represent structural inconsistencies that prevent approval. The complete preview now shows weekly lift frequency, working sets, average planned %TM, competition-specific set percentage and session-time demand before the original cycle is saved.

Newly reviewed meet cycles freeze the quality-gate snapshot and policy identity for later audit. Legacy cycles remain valid. v2.67 deliberately leaves the v2.65 adaptive rules unchanged and adds deterministic 8/12/16/20-week simulation coverage across different schedules, experience profiles, sparse history, units and event types. See `docs/program-quality-gate.md`.

## v2.66 — Cycle Observability & Reproducibility

Loadnote now preserves the decision environment around a powerlifting cycle rather than only the resulting Calendar changes. Newly reviewed phase programs and meet cycles freeze release/schema/policy metadata, and every normal v2.66 weekly review freezes the exact deterministic controller recommendation that was shown before athlete approval. The displayed recommendation, athlete-selected action and resulting Calendar revisions remain separate records, so an override never rewrites what Loadnote originally recommended.

Coach → Programming now includes a read-only **Cycle Journal** derived from the existing source program, weekly reviews, Calendar, linked workouts, event results and transition baseline. It can show what Loadnote knew, what it recommended, what the athlete chose and what later evidence was observed without maintaining a second training database or claiming causation. Outcome linkage requires exact scheduled-session and prescription lineage; awaiting, unobserved, revised/deviated and observed evidence remain distinct.

The release also adds deterministic recommendation replay/fingerprints and a decision-data audit. That audit found and fixed two null-handling errors in next-block objective logic: missing transition capacity change and missing recent average RPE could be converted to numeric zero. Unknown values now remain unknown, and starting-prescription numeric normalization was hardened the same way. v2.66 does not change the v2.65 training rules. Schema v25 remains unchanged. See `docs/cycle-observability.md`.

## v2.65 — Phase-Specific Cycle Decisions

Meet-cycle Decisions now uses an explicit policy for each training phase instead of treating accumulation, strength, peaking and taper as the same decision environment. Accumulation uses a higher bar before optional upward loading, the accumulation → strength boundary does not stack an extra increase onto the planned intensity transition, and strength retains guarded competition-specific progression when completion, RPE and within-phase capacity evidence agree.

Peaking is now deliberately asymmetric: Loadnote never adds load or volume, but repeated directly comparable competition-lift work above its approved RPE caps can support reviewing one program increment lower on the next peak exposure. Taper and event week are protected from adaptive escalation or dose replacement. Every change remains future-only, bounded to the next week and requires explicit athlete approval.

New weekly reviews freeze the exact phase policy used so later cycle analysis can reconstruct not only what Loadnote changed, but what actions were allowed and why. Legacy weekly-review records remain valid and schema v25 is unchanged. See `docs/phase-specific-decisions.md`.

## v2.64 — Evidence-Backed Starting Prescription Intelligence

Before a new phase-based powerlifting program is approved, Loadnote can now summarize the athlete's last 28 days of auditable squat, bench and deadlift training and form a conservative starting-structure suggestion. The evidence stays lift-specific and uses confirmed competition identities plus confirmed close variations for workload context; only competition-lift RPE-aware estimates contribute to capacity direction.

The suggestion can propose 1–3 exposures per lift, 2–4 working sets per exposure, recent compatible training weekdays, straight versus repeated top/back-off primary structure, and a 0.5 or 1.0 percentage-point weekly progression step. It never infers a training max. Sparse logs remain explicit, and low RPE by itself never earns a larger progression step. High recent effort or a supported lower estimated-capacity direction may only make the initial weekly step more conservative.

Nothing is applied automatically. The athlete can explicitly choose **Use evidence suggestion**, then edit every field before generating the program. The full preview compares the selected structure with the evidence suggestion, and newly reviewed phase programs freeze that comparison as an additive starting-prescription audit snapshot so the eventual training cycle can be reconstructed accurately.

No top-level training-data schema migration is introduced in v2.64. Schema v25 remains unchanged.

## v2.63 — Secure Production Coach Boundary

The normal consumer Coach path now uses a server-owned AI boundary. The browser sends only the athlete's question, bounded recent conversation history, and structured Loadnote training context. The Loadnote server owns provider credentials, provider/model selection, the trusted Coach system prompt, upstream timeout handling, and structured-response validation.

Production online Coach requests require an authenticated Loadnote account and the existing cookie/CSRF or bearer-session boundary. Raw provider-style message arrays, browser API keys, model names, provider choices, custom base URLs, and client-supplied system prompts are rejected. Historical browser API keys from older development builds are removed on upgrade and are no longer used by the consumer app.

Coach context is now explicit about units: stored workout, PR, bodyweight, goal, trend, and recommendation weights are represented as kilograms before leaving the device, while the athlete display unit remains separate metadata. Current athlete goals and the v2.61 active-program lifecycle are included as structured context. AI output remains advisory only and cannot directly modify a workout, program, training max, or adaptive decision. When the athlete is signed out, offline deterministic coaching remains available without sending an online Coach request.

No training-data schema migration is introduced in v2.63. Schema v25 remains unchanged.

## v2.62 — Gym-Floor Mobile Polish

v2.62 focuses on the interface used during an actual workout. Mobile logging now gets a compact one-handed dock for the current set, rest timer and Finish action; numeric fields advertise the appropriate mobile keyboard and Enter advances through load → reps/hold → RPE before moving to the next unfinished set.

Each strength set can show the matching set from the most recent prior session. A blank set can explicitly **Use last** to copy only the previous load and reps/hold duration. Stored weights remain kilograms internally and are converted only for the active display unit; prior RPE and completion state are never copied.

Draft state remains local-first and recoverable. The Train navigation indicates an unfinished workout, the dock follows the active logger and disappears when the mobile keyboard is likely covering the viewport, and an already-loaded workout can still be reviewed and saved while the network is offline. Entered sets/exercises now require confirmation before destructive removal, while blank rows still remove immediately.

This release does not add a new training decision, progression rule, cloud dependency or training-data schema. Schema v25 is unchanged.

## v2.61 — Active Program Lifecycle

Loadnote now coordinates reviewed phase programs and mock/competition meet cycles through one deterministic lifecycle: **current program → current week/phase → next training action → timely review → event/program closure → frozen transition baseline → next-program handoff**. Home, Coach and post-workout continuity use the same next-action state rather than maintaining separate ideas of what the athlete should do next.

Weekly and phase reviews only block progression while their existing future-only adjustment window is still open and the reviewed period is fully resolved. If that window is missed, the missing review stays visible as historical context but does not trap later training or retroactively rewrite prescriptions. Unresolved prior Calendar sessions still block ambiguous advancement.

Meet cycles can now create the same immutable transition evidence used by goal-aware next-block planning. Athlete-entered mock/competition results are captured in the handoff as event evidence but remain separate from RPE-aware estimated capacity, tested/known 1RM and training max. The stored transition record remains version 1 with additive metadata for rollback compatibility; schema v25 is unchanged.

No new load/volume progression heuristic is introduced in v2.61. Existing weekly/phase evidence rules and explicit athlete approval remain responsible for actual prescription changes.

## v2.60 — Consumer Profile & Onboarding

Loadnote now presents the intended five-part consumer navigation directly: **Home → Train → Progress → Coach → Profile**. Calendar, Food, Measurements, Photos and Tools remain available from Profile so secondary functionality stays accessible without competing with the core training loop.

Profile now owns the consumer account/sync surface, training setup, display preferences and secondary destinations. Training setup reuses the existing constraint-aware programming profile instead of introducing another athlete-profile schema, and powerlifting athletes can jump from Profile to the existing confirmed competition-lift mapping workflow. First-run onboarding now points athletes toward training setup, their first logged session and optional account/sync rather than demo data.

Signed-in athletes also have self-service account deletion under Profile. Deletion requires the authenticated CSRF boundary, removes the durable Loadnote account identity and account-scoped remote structured-training snapshot, clears this device's sync acknowledgement metadata, and deliberately leaves local training data on the device unless the athlete erases it separately.

No training-data schema migration is introduced in v2.60. Background sync, photo cloud storage, production store signing, subscriptions and provider-specific native provisioning remain later milestones.

## v2.59 — Safe Account Sync

Signed-in athletes can now choose **Sync now** to safely synchronize the structured training record covered by `loadnote-sync-v1`. Each device keeps a separate acknowledged shared base in device-only storage, compares that base with current local and cloud state, automatically combines only one-sided/non-conflicting changes, and stops for explicit review when the same record changed differently.

A device with cloud data but no trustworthy shared base does not guess how to merge histories. The athlete must explicitly choose the device copy or the cloud copy once. Applying incoming cloud data creates a local recovery snapshot first. Pull-only sync rechecks the cloud revision immediately before local application, while uploads use the v2.58 compare-and-swap revision boundary. Stale reviews stop and must be rerun instead of overwriting newer cloud state.

Sync remains **manual** in v2.59 so workout logging stays fully local/offline and a network failure cannot interrupt training. Progress-photo binaries, recovery snapshots, device/display preferences, sync-base metadata and provider/API configuration remain outside the structured account snapshot. Background sync, photo cloud storage and multi-instance transactional storage remain later commercial-readiness milestones.

## v2.58 — Account-Scoped Remote Training Storage

Loadnote can now persist one verified structured-training snapshot per authenticated account behind a server-authoritative monotonic revision. Remote writes are compare-and-swap: a client must name the revision it read, and a stale different snapshot receives a conflict instead of overwriting newer remote training data. Exact-package retries are idempotent for unreliable mobile networks.

The server reuses and hardens the v2.55 `loadnote-sync-v1` package contract, verifies workout/Calendar relationship integrity before storage, verifies persisted packages again on read, and keeps account scope derived from the signed session. The Account panel can show whether remote storage is empty or which revision exists, but **automatic sync remains off**. Remote fetch/upload helpers never automatically replace local training history. See `docs/remote-training-storage.md`.

## v2.57 — OIDC Identity & Persistent Account Store

Loadnote can now connect the v2.56 session boundary to a real standards-based identity provider. The backend implements OpenID Connect authorization-code flow with PKCE, state and nonce verification, server-side code exchange, RS256/JWKS ID-token verification and strict issuer/audience/time checks. A verified provider subject resolves to a durable Loadnote account record rather than using email as identity.

The first account store is an atomic file-backed adapter intended for one Loadnote server instance. It survives restarts and keeps provider subjects server-side, but it is not a substitute for a transactional database when Loadnote eventually runs multiple API instances. Production authenticated deployments must explicitly configure both the account-store path and OIDC provider. Tools now has a small Account surface for sign-in/status/sign-out and explicitly says that workouts are still local until cloud sync exists. See `docs/oidc-account-store.md`.

## v2.56 — Account Identity & Authentication Foundation

Loadnote now has a real server-side account/session boundary without pretending a production sign-in provider already exists. A trusted external identity can map to a stable opaque Loadnote account ID, the server can issue short-lived signed application sessions, cookie-authenticated state-changing requests require CSRF, and account-scoped endpoints no longer have to trust a client-supplied account identifier. Session credentials stay out of localStorage.

Production backend deployments now default toward authenticated access and refuse to start with required auth but no sufficiently strong server secret. Cross-origin credential access is explicit instead of wildcard. A development-only session issuer exists solely for integration tests/local development and is forcibly disabled in production. Consumer backend configuration controls were removed from the normal food-entry UI. See `docs/auth-architecture.md`.

This is still an authentication foundation, not complete consumer accounts: Apple/Google/email sign-in, persistent account storage, recovery, linking, refresh/revocation infrastructure and actual cloud synchronization remain later milestones.

## v2.55 — Sync-Safe Training Data Foundation

Loadnote now has a deterministic account-data sync model before any cloud transport is introduced. Structured records are compared by stable identity against a known shared base, allowing safe one-sided changes while turning true concurrent edits into explicit conflicts instead of using last-write-wins. A conflict-free record plan is still rejected if the combined result would break workout/Calendar relationship integrity.

The first sync protocol deliberately excludes progress-photo binaries, local recovery snapshots, device/display preferences and API/provider configuration. It does not create accounts or send data over the network yet; it defines the package, manifest, preflight and three-way merge rules that a later authenticated sync service must honor. See `docs/sync-architecture.md`.

## v2.54 — Mobile Release Foundation

Loadnote now has an explicit mobile packaging boundary instead of only having Capacitor dependencies installed. The release adds a Capacitor configuration, reproducible `www/` bundle validation, runtime detection for browser/installed/native surfaces, and safe-area handling for mobile navigation and gym controls. CI now builds and checks the mobile bundle so missing assets, version drift, or accidentally packaged server/development directories can fail the release before browser tests.

This is infrastructure rather than a claim that Loadnote is already commercially distributed. Native iOS/Android projects, final store identifiers/signing, accounts, cloud sync, subscriptions and production telemetry remain separate milestones. See `docs/mobile-release.md` for the current package contract and acceptance steps.

## v2.53 — Useful Progress Analytics

Progress now starts with a compact 4-week comparison that answers a few useful questions without turning training into a score: how often you trained, how many strength sets you actually logged, how consistently RPE was recorded, how scheduled sessions resolved, and what your strongest recent performance evidence looks like. Confirmed competition lifts are prioritized; athletes without those mappings see their most-trained rep-based movements instead.

Performance comparisons use RPE-aware demonstrated-capacity estimates only when both 4-week windows contain enough evidence days. Sparse data stays visible without a percentage-change claim, and logged load, estimated capacity, tested 1RM, training max and prescribed load remain distinct concepts.

## v2.52 — Data & Reliability Hardening II

Loadnote now audits whether the records that power adaptation actually agree with one another, not only whether individual loads and RPE values look valid. It checks workout ↔ Calendar links, captured Calendar revision identity, planned-work snapshots, duplicate linked completions and revision-history consistency. Blocking relationship issues are surfaced in Tools and stop next-block handoff rather than letting ambiguous evidence flow into programming.

Routine JSON backups now include a deterministic integrity fingerprint that is verified before replacement import, and new automatic recovery snapshots carry the same kind of accidental-corruption check. Older backups and snapshots remain compatible; they are treated as legacy/unverified rather than rejected. The fingerprint is a corruption check, not cryptographic authentication.

## v2.51 — Week-to-Week Training Continuity

Saving a workout now closes the loop instead of ending at “workout saved.” Loadnote summarizes the evidence that was actually recorded, preserves partial or shortened sessions without pretending missing work happened, surfaces any unresolved prior scheduled sessions, and shows the next scheduled workout. Home carries that continuity forward after today's training is logged. Past scheduled sessions without a linked workout remain unresolved until the athlete explicitly resolves them; Loadnote does not silently count them as missed or skipped.

## v2.50 — Adaptation Explanation Layer

Loadnote now connects approved programming changes back to the exact evidence that supported them. When a weekly or phase review changes an upcoming scheduled workout, Home and Decisions can show **What changed & why**: the affected lift, exact set/load change, the accepted review source, and the relevant completed-set/RPE evidence. These explanations are deterministic and reconstructed from the saved review plus Calendar revisions; they do not invent AI rationale or claim that logged performance proves fatigue, recovery, or physiological adaptation.

## v2.49 — Workout Logger Speed & Clarity

The gym-floor logger now prioritizes the next set instead of making the athlete repeatedly navigate the form. One active unfinished strength set gets a compact one-tap RPE/completion strip, completion advances to the next entered set, and **Done without RPE** preserves honest missing-effort evidence. Adding a set is now labeled **+ Same Set** because it duplicates the prior load/reps and intentionally clears RPE. Previous performance stays visible as a compact summary, with the full comparison available on demand.

## v2.48 — Today → Train

Home now puts the next action first. If a reviewed session is scheduled for today, Loadnote shows it in a dedicated Today card with the session goal, exercise/set summary, and one **Start workout** action. An unfinished linked draft becomes **Resume workout** after reload instead of creating a duplicate. Scheduled sessions can only be started on their saved Calendar date; reschedule first when plans change so strict planned-versus-performed evidence remains auditable. Unscheduled logging still works normally.

## v2.47 — Real-world launch hardening

Before the first full Loadnote-directed training cycle, v2.47 hardens the data path rather than adding another programming layer. Tools now includes a training-data health audit for invalid loads/RPE values, missing-RPE coverage and extreme same-exercise load outliers. Corrected workout revisions stay visible as history but do not replace the active workout record. JSON imports now validate meet-cycle, adopted-program and frozen-transition structures before replacing local data. The next-program handoff also blocks on unresolved current load/RPE integrity issues while corrected historical revisions remain non-blocking evidence. No new programming action or schema migration is introduced.

## v2.35 — Mock meet vs competition meet

Meet-prep cycles now explicitly distinguish **Mock meet** from **Competition meet**. Legacy cycles continue to behave as mock meets. New competition cycles require a meet name, keep their results in separate competition-result history, and show competition-specific wording throughout Decisions and the post-cycle recap. Neither event type receives automatic attempt selection; competition results are athlete-entered and are not treated as verified federation records.

## v2.34 — Actual mock-meet results and post-program review

A scheduled flexible mock-meet cycle now allows athlete-entered competition squat, bench and deadlift attempt results on the approved event date or later, including passed/missed attempts and auditable corrections. Loadnote reports each lift's best made attempt and only calculates a total when all three lifts have successful results. A compact retrospective training recap keeps verified linked workouts, planned sets and estimated-capacity observations distinct from real meet-day results. No automatic attempt selection or prescription changes.

## v2.33 — Per-lift training response

Decisions now exposes a compact, optional training-response history across completed weeks and phases in a scheduled flexible meet cycle. It separates original squat/bench/deadlift working sets from linked actual work and directly comparable RPE values; an RPE-aware within-phase estimated-capacity comparison appears only with four distinct eligible competition-lift dates spanning 14 days. Unlogged sessions and sparse phases are explicitly identified. These are descriptive training observations, not proof of an optimal program, a recovery measurement or permission to change approved prescriptions.

## v2.32 — Weekly and phase-transition reviews

In Decisions, a scheduled flexible mock-meet cycle now offers a review for every completed training week. You can inspect linked workout execution and RPE compared to the original prescription, then keep the plan or explicitly approve a narrowly bounded one-set reduction on eligible lifts in the **next week only**. Phase-transition weeks are identified and remain review-first; peak/taper and mock-meet attempts are not automatically altered. Reviews and dated Calendar revisions preserve the original program and historical logs. No new state migration is required.

## v2.31 — Phase-aware Decisions

An explicitly scheduled mock-meet cycle now guides the athlete through accumulation, strength, peaking, taper and mock-meet weeks. Decisions shows the current week, phase-specific priority, next planned training, review dates and optional per-lift original-versus-linked-actual evidence. Incomplete logging is not a skipped session, and RPE-cap comparisons require unchanged plans recorded before training. This is read-only context; it does not approve or silently rewrite the original program.

## v2.30 — Flexible mock-meet cycles

**Decisions → Programming → Phase-based program builder → Flexible mock-meet cycles.** Create and save the phase proposal as reviewed lift setup, then choose an 8, 12, 16, 20 or custom **7–52 week** cycle, 1–4 peak weeks, 1–2 taper weeks, and a Saturday/Sunday mock meet in the final week. Accumulation and strength share the remaining weeks. Preview every week and working set, preserve the approved original, and schedule the workouts with an independent athlete confirmation. Original phase programs and completed history are not overwritten. The mock-meet date is a marker; the software never picks maximal attempts. The full-cycle weekly and phase-decision workflow remains a subsequent milestone.

## v2.29 — Decisions built around the athlete’s next action

The Decisions overview now prioritizes the current training plan, compact competition-lift summaries, programming reviews, optional program builders and adjustment history. Missing decision evidence links to the existing workout logger. The old v2.7 feature label is gone, accordion titles wrap cleanly on mobile and all existing training logic, past data and athlete approvals are unchanged.

## v2.28 — Reviewed meet-peak training proposal

**Decisions → Programs → existing phase proposal → Meet preparation timeline** now includes an expandable week-by-week competition-lift session example with separate squat, bench and deadlift evidence. Training maxes and the original reviewed primary exposure days determine bounded example targets; recent dated logs flag additional individual review. This does not schedule a peak, infer an athlete's safe maximal single, select meet attempts, or overwrite prior workouts.

## v2.27 — Set-by-set workout guidance

In **Train**, scheduled workouts show each set’s original load/reps/RPE cap and a compact next-set explanation based on the last explicitly checked set. A cap exceedance or modified work triggers review language, not automatic loading or a competing training engine. History and approved plans remain separate and immutable; the existing draft mechanism retains completed-set state.

## v2.26 — Training targets where you train

Scheduled workouts now show the approved prescription, previous exact-identity strength performance and a concise explanation of any approved phase changes in a collapsed “Why this workout?” section on both the weekly plan and active logger. The main logging path remains unchanged; insights do not silently change sets, loads or saved history.

## v2.25 — Phase-programming feedback loop

**Decisions → Programs → Phase review / Accepted phase decision outcomes** links the previous approved per-lift decision, comparable next-phase training observations and the independent current phase-review finding. Feedback is review-only; the existing adjustment rules and explicit athlete approval remain required. Missing, ambiguous or altered training prevents a favorable-response claim.

## v2.24 — Phase decision outcomes

**Decisions → Programs → Phase review → Accepted phase decision outcomes** compares confirmed per-lift adjustments with linked next-phase training, effort caps and eligible competition-lift estimated-capacity observations. Review-only and explicitly non-causal; missing or changed sessions withhold comparisons. Existing workouts, approvals and Calendar sessions remain untouched.

## v2.23 — Competition-lift performance context

Phase previews and saved-program comparisons include dated, identity-specific estimated-capacity trends for competition squat, bench and deadlift. Each lift's trend supplements workload evidence and explains when more information or an athlete review is needed. Variations, incomplete RPE, and future-edited records do not silently supply competition performance evidence. No existing program or workout is changed.

## v2.22 — Athlete-reviewed workload choices

**Decisions → Programs → Phase-based program builder** explains independent per-lift workload observations and can regenerate a NEW proposal with an explicitly selected one-set-per-exposure reduction when recent matching training and RPE are sufficiently documented. Keep is the default; no existing approved programs, Calendar sessions or workout history change. No automatic volume increase or validated optimal dose is claimed.

## v2.21 — Lift-specific workload comparison

**Decisions → Programs → Phase-based program builder** compares reviewed first-week competition and variation sets, workout exposure frequency, and RPE coverage with the past 28 days of logged training. These are evidence and cautions, not optimal-volume or medical fatigue claims; no prescriptions are changed automatically.

## v2.20 — Meet preparation preview

**Decisions → Programs → Phase-based program builder** now offers an optional reviewed competition timeline after an existing phase sequence. It does not prescribe actual peaking workouts, attempts or training loads. Existing workouts, scheduled sessions and reviewed programs are preserved.

## v2.14 — Phase-based proposals

**Decisions → Programs → Phase review** compares completed phase evidence and offers independently approved next-phase load or set reductions. Sparse evidence withholds adjustments; original programs, completed workouts and deloads stay intact. No automatic increases or phase extensions. See [rules, safeguards and limits](docs/phase-review.md).

The [phase-based builder](docs/phase-builder.md) connects accumulation, strength and deload with independent lift schedules and explicitly selected variations. Existing four-week programs and their reviews remain separate.

## v2.13 — Programming constraints

**Decisions → Programs → Programming profile** records your goal, available days, time budget, equipment and exercise restrictions. The builder enforces supported constraints and preserves the profile used in each reviewed proposal. Preferences and reported priorities stay visible without being treated as diagnosed weaknesses. Existing programs and logs are unchanged. See [definitions and limits](docs/programming-profile.md).

## v2.12 — What happened after adjustments

**Decisions → Programs → After your adjustments** shows original plans, approved changes and recorded follow-up work. Per-lift counts separate following the plan from having comparable RPE evidence. Missing or changed work stays visible; insufficient data never becomes a success claim. Date filtering respects historical knowledge and the report does not change your data. See [definitions and limits](docs/program-outcomes.md).

## v2.11 — Program review and adjustment proposals

In **Decisions → Programs**, review a completed builder-program week, inspect per-lift evidence and recovery context, and preview optional future load reductions. Explicit approval creates schedule revisions while preserving original plans and completed workouts. Sparse or uncertain evidence requests review instead of inventing progress. See [policy, safeguards and limits](docs/program-review.md).

## v2.8 — Plan timing

Use **Start workout now** to explicitly record the start of today's new session. Plan recaptures become timestamped revisions while the original prescription stays intact. Drafts and backups preserve this optional history; legacy records stay unknown. Same-day original plans can qualify in follow-up comparisons when captured before the recorded start. See [provenance and limits](docs/session-timing.md).

## v2.7 — Using and reviewing decisions

Withheld lift cards offer an expandable evidence checklist with links to existing editors. Decision settings & evidence includes a collapsed weekly review separating suggested/chosen direction, saved planned loads and completed loads. Different set/rep structures and uncertain plan timing remain unclassified. No recommendation is applied automatically. See [review definitions](docs/decision-use.md).

## v2.6.3 — Context-aware feedback

Decision performance includes expandable context-matched observations and a read-only rule comparison. New feedback captures block context; older events stay unknown. Counts and exclusion reasons remain visible, with means withheld below three unique follow-ups per response/context. This is not causal evidence, automatic personalization or a policy change. See [definitions and limitations](docs/context-feedback.md).

## v2.6.2 — Focused training experience

- Home starts with the workout action, an optional plan preview and a concise 30-day training summary; session/status detail remains expandable.
- Device connection and export controls are collapsed behind a compact Device & backup control; the backup reminder remains visible but expands for its explanation and actions.
- Decision Center shows Squat, Bench and Deadlift recommendations first; historical review, readiness, mapping and outcome reports are grouped under Decision settings & evidence.
- Each withheld decision displays the actual recorded evidence blocker and next step; the engine's evidence requirements and historical attribution remain unchanged.
- Training safety remains available on the Decisions screen. No data migration or coaching policy change.

## v2.6.0 — Block-aware decisions (Part 1)

Decisions now explains the **recorded training-block phase** beside each compact squat/bench/deadlift card. It uses explicit block type and progression intent, not a guess from the block name, goal text or a single heavy set. A General block with Testing intent is interpreted as Testing, with its provenance displayed. Return, Accumulation, Strength, Peaking, Testing and Deload have phase-aware plan-preserving guidance.

A testing/deload/peaking block prevents an unplanned Increase suggestion from overriding the saved plan. Contradictory explicit phases withhold direction for review. Missing training maxes, known 1RMs and incomplete history are displayed as limitations, never silently inferred or backfilled. The existing competition-lift exercise mapping and RPE-aware evidence remain the basis of trends, and submaximal singles are not relabeled tested 1RMs.

This is **Part 1 only**: no personalization from feedback, automatic threshold tuning, editing recorded blocks, program changes or data migration.

## v2.5.5 — Update visibility patch

An installed Loadnote page now checks for updated app assets when opened and when returning to the foreground (at most once per minute). A newer version shows a save-before-update banner; an active workout is not silently reloaded. The visible footer, release metadata, package version and offline cache are synchronized.

## v2.5.4 — Simpler first view

- The five main navigation destinations are Home, Train, Progress, Decisions and More; desktop and mobile secondary destinations are grouped by task.
- Home starts with the training command, plan and weekly rhythm; quick-start links, six metrics and detailed reports remain under **More from your training**.
- Decisions starts with three compact lift recommendations. Expand a lift for next-exposure guidance, the optional athlete response, and audit evidence; historical date/replay controls and legacy programming setup stay under labeled dropdowns.
- Navigation and form state remain local. No logged workouts, programs, decision logic or storage schema are changed.

## v2.5.1–v2.5.3 Feedback analysis completion

v2.5.1 distinguishes how many directional overrides were **recorded** versus how many have a unique observed next exposure. The report exposes separate denominators, outcomes and still-pending/overlapping cases; it does not infer that the athlete followed the intended direction.

v2.5.2 gives lift-filtered decision/evidence trails with exact workout-ID navigation into Train history, rather than stopping at a shared workout date. The linked card is highlighted when the workout still exists.

v2.5.3 separates missing baseline evidence from pending or beyond-window outcomes; shows both all-feedback outcome coverage and comparable coverage; excludes future-dated activity and feedback saved or edited on/after the outcome workout from independent prospective outcome counts. Descriptive coverage labels are not statistical confidence scores.

This is one cumulative v2.5.3 code release. No storage migration, automatic threshold update or change to prescribed training.

## v2.5 Decision performance and outcome attribution

Decisions now includes an expandable, lift-filtered **Decision performance** report: Accept / Modify / Ignore rates; uniquely observed next exposures; pending, expired and overlapping feedback; capacity/RPE summaries by response; and direction-override patterns with auditable workout evidence.

Attribution rule: a squat/bench/deadlift workout contributes only one outcome for that lift. If multiple saved decisions lead to that same next usable exposure, the latest preceding decision receives the attributed outcome; earlier events remain visible but are marked overlapping and excluded from independent outcome statistics. This does not prove a choice caused a performance change. At under three unique follow-ups the view says Collecting feedback; three to nine says Early pattern; ten or more says Reviewable history. These are coverage descriptions, not confidence scores.

The release is read-only analytics. No automatic learning, rewritten training logs, exact load advice or stored-state migration.

## v2.4 Athlete decision feedback

v2.4 adds a local feedback loop to live Decision Center recommendations. For today's current-corrected squat, bench and deadlift decisions, the athlete can **Accept**, **Modify**, or **Ignore** the recommendation.

Modify records the athlete's chosen direction (Increase, Hold, or Reduce) plus an optional reason. Each response preserves the decision snapshot that was shown at the time, including the engine version, rationale, next-exposure guidance and supporting evidence.

Decision history automatically links a saved response to the next usable exposure for the same saved competition-lift exercise identity. Historical replay remains read-only so hindsight cannot be recorded as live athlete feedback.

This release only records and displays feedback. It does not automatically personalize thresholds, alter programs, select exact loads, or assign confidence scores.

## v2.3 Decision backtesting

v2.3 adds walk-forward historical validation for the Decision Engine. Historical decisions are replayed at explicit cutoff dates using only information available at that point, then compared with the next usable competition-lift exposure.

The report measures observed outcomes rather than treating historical programming choices as a correct-answer label. It includes abstention rate, outcome coverage, next-exposure capacity response, Increase/Reduce follow-up behavior, warning misses, and side-by-side threshold sensitivity.

Decision thresholds are now explicit and testable, but v2.3 still does not automatically optimize them, assign a confidence percentage, or choose exact kilograms.

## v2.2 Decision workflow

The Decision Center now answers three questions for each competition lift: **What is the decision? What should the next exposure do? What should I watch next?** The engine returns deterministic next-exposure and watch-next guidance alongside Increase, Hold, Reduce or Insufficient evidence.

Exact kilograms remain outside the decision engine. Loadnote still separates demonstrated capacity from programming prescription and does not automatically change workouts, schedules, training maxes or programs.

## v2.1.4 iOS date inputs

iOS Safari date controls now have their native intrinsic width explicitly reset so date fields stay inside narrow cards and two-column mobile forms. The fix preserves the date picker while preventing the browser's built-in control width from overflowing its container.

## v2.1.3 Responsive form controls

Form controls now follow a shared responsive layout contract so inputs, selects and textareas cannot force cards or panels wider than the viewport. Flex and grid form children are allowed to shrink correctly, while compact workout-set controls keep their intended sizing.

A mobile browser regression now checks visible form controls across the main app destinations for card and viewport overflow.

## v2.1.2 More and disclosure polish

The mobile More sheet now uses the same card-based visual language as the primary app, with clearer labels and short descriptions for Food, Calendar, Measurements, Photos, Tools and Gym mode.

The Decisions/Coach disclaimer and in-app privacy summary have been updated to reflect the current local-first decision-support architecture, optional external AI requests, and the read-only nature and limitations of training recommendations.

## v2.1.1 Progress and Decisions hierarchy

Progress now opens with a compact overview of recent training, saved records, and body-progress destinations before deeper evidence. Training Review remains available but collapsed by default.

Decisions now uses an answer-first hierarchy: the squat, bench and deadlift decision cards appear before readiness diagnostics. Evidence readiness, role mapping and the evidence contract remain available as expandable audit layers.

## v2.1 Simplified navigation

v2.1 reorganizes the app around the athlete's main jobs instead of exposing every feature equally. Mobile navigation is now **Home · Train · Progress · Decisions · More**. Nutrition and other lower-frequency tools remain available under More rather than occupying permanent primary navigation.

**Progress** now contains Training Review and personal records, keeping deeper analysis out of the daily Home experience. **Decisions** opens directly to the Decision Center, with Next Decision and Decision Readiness first; legacy coaching insights, chat, goals, athlete profile and program tools remain available without being removed.

The information architecture follows progressive disclosure: show the answer first, explanation second and detailed evidence only when expanded. No stored training data or schema changes are required.

## v2.0 Training Decision Engine

v2.0 introduces the first read-only **Training Decision Engine** for the competition squat, bench press and deadlift. It evaluates existing Decision Readiness evidence and returns one of four directional outcomes: **Increase**, **Hold**, **Reduce**, or **Insufficient evidence**. Each decision keeps demonstrated capacity separate from training prescription, explains the evidence behind the outcome, respects conservative return/re-entry context and requires an explicit analysis date so future workouts cannot leak into earlier decisions.

Submaximal singles remain observed load/RPE evidence rather than inferred capacity. The engine does not automatically change workouts, schedules, programs or training maxes, and it does not publish a numeric confidence score before walk-forward backtesting can support one. See [the decision-engine contract](docs/decision-engine.md).

## v2.0 UX

The v2.0 UX pass focuses on progressive disclosure: show the useful answer first and keep deeper evidence available without letting analytics dominate the main interface. **Training Review now collapses by default** and can be expanded when the athlete wants the full review. Athletes can also choose which strength exercises to display, including one or more selected lifts instead of rendering every exercise in the review range.

These controls are presentation-only. They do not change workout history, calculations or stored data. The existing analysis date, review range, training-block context, evidence mode, trends, supporting sessions and workout-edit links remain available inside the expanded review.

Coach → Programs now also loads the read-only **Next Decision** view in the browser. It shows Increase, Hold, Reduce, or Insufficient evidence for squat, bench and deadlift using the same analysis date and replay mode as Decision Readiness, with the reason and supporting signals visible on demand.

## v1.17 History cleanup & coverage

Workout History now offers a review-only cleanup panel: unusual middle-set loads, possible exercise aliases with side-by-side history, and athlete-confirmed block coverage. Training Review links to the existing workout editor and shows submaximal singles as load/RPE observations, without new capacity estimates. No corrections or identity merges happen automatically. See [cleanup rules](docs/history-cleanup.md).

## v1.16 Evidence clarity

Training Review can now select a specific training block. Low-RPE work, missing RPE and submaximal singles have distinct explanations. Review, block analysis and Decision Readiness share a stricter capacity-evidence rule: multi-rep sets at RPE 6–10 or observed singles at RPE 10. Legacy PR/estimated-1RM calculations and saved records are unchanged. Displayed capacity trends may change because submaximal singles no longer masquerade as RPE-adjusted estimates.

## Training Review

v1.15 adds a compact **Training Review** below Strength Progress: dated weekly outcomes, separate prescribed-load/logged-load/capacity trends, block interpretation and expandable supporting sessions. Switch between corrected history and as-recorded replay. Missing evidence stays unknown; reviews never apply training changes. See [review definitions and replay limits](docs/training-review.md).

## Training Prescription & Session Intent

v1.14 adds **This week** on Home and **Scheduled sessions** in Calendar. Schedule a captured template/program/logger plan, start its linked draft, and explicitly reschedule, skip or cancel. Overdue sessions without a workout stay unconfirmed. See [scheduling and adherence definitions](docs/scheduling.md).

The workout logger can record a session role, goal and an immutable snapshot of planned sets separately from completed performance. Templates, repeated workouts and generated program days capture their loaded work automatically; a manual session can use **Use entered work as plan** before training. If execution changes, record the reason without rewriting the original plan.

History, block analysis and Decision Readiness now report planned-session coverage and planned-set completion. Missing planned work remains unknown rather than being treated as nonadherence. Loadnote still does not make or apply training decisions. See [the prescription contract](docs/session-intent.md).

## Athlete Model & Decision Readiness

Coach → Programs now includes a per-lift Decision Readiness panel. Confirm competition lifts and variation relationships, inspect an explicit analysis date, and compare logged load, RPE-aware estimated capacity, block training maxes, known 1RMs and legacy profile benchmarks without collapsing them into one “max.” Current-corrected analysis supports historical context entered later; Historical as-recorded replay withholds block and role knowledge that was not yet recorded and flags legacy timestamp limits.

v1.13 reports evidence quality and execution context only. It does not automatically change loads, prescribe deloads or enable the v2 decision engine. See [the evidence contract](docs/decision-readiness.md).

## Training Data Integrity

Schema 12 assigns stable identities to exercises without rewriting the labels in saved workouts. Compact spelling variants are linked automatically; Tools → Exercise identities & aliases can merge semantic aliases such as “Adduction Machine” and “Hip Adduction.” Analysis and previous-session lookup follow the stable identity.

Workout edits and deletions retain bounded revision snapshots with History-level undo. Duplicate creates a new draft instead of editing the source session. Imports show added/changed/removed record counts and save a local recovery snapshot before replacement; exported backups omit nested recovery payloads to stay portable.

## Training Block Context

Under Workouts, open Training Block Context to add a current or historical date range. Block dates are inclusive; open-ended blocks must end before a later block begins. Optional training maxes are programming choices, while known 1RMs are athlete-reported benchmarks. Both store kg and a known-on date. Neither becomes a capacity estimate.

Block analysis is explicitly retrospective and filters workouts through the analysis date. Three distinct performance days with usable reps and RPE are required for estimated-capacity trends. Prescription coverage and planned-set completion appear only where planned-session evidence exists. See [block API and backtesting](docs/training-blocks.md).

## Current features

- Log strength, timed holds and cardio. Review before saving; edit with revision-backed undo or duplicate a session into a new draft.
- Restore unfinished drafts, reorder exercises, use Focus mode and run a rest timer with pause/resume and refresh recovery. Review and timer controls stay in the page.
- Browse paginated history, filter dates, compare workouts and chart exercise progress. Strength charts include optional RPE in estimated 1RM, matching the training dashboard.
- Track food portions, edit entries, review barcode refreshes and mark complete nutrition days.
- View weekly activity, measurements, records, photos and training recommendations. Fatigue scoring waits for sufficient history; plateau signals require multiple sessions.
- Use coach insights, chat and suggested questions with light/night-mode styling.

## Run locally

Use Node.js 22. Run `node scripts/serve.js` and open `http://127.0.0.1:8000` for the static local app. `npm start` runs the optional backend; see its account/Coach configuration before enabling network features.
The static app and Node checks do not require dependency installation.
Styles and charts ship with the app. After the first online load completes offline setup, workouts, history, timers and charts can be used offline. Online coaching and food lookup still require internet.

## Checks

- `npm test` — Node unit and integration tests.
- `npm run check` — production, script and test JavaScript syntax.
- `npm install --ignore-scripts`, then `npx playwright install chromium` — browser-test dependencies.
- `npm run test:browser` — desktop and mobile-viewport Chromium regressions.

Most behavioral tests stub charts and disable service workers. The offline suite uses real bundled assets and enabled service workers. They cover behavior and selected layout/contrast checks, not full production rendering, offline behavior or iOS Safari. See [testing](docs/testing.md).

## Repository and releases

Develop changes on a branch and open a pull request. The read-only GitHub Actions test workflow runs on pushes and PRs; it does not deploy. Review checks before merging. GitHub Pages serves the static app; the optional coach backend requires separate hosting.

`package.json` is the release-version reference. Update the release helper, app footer, service-worker cache, README and newest changelog entry together. Tests reject disagreement. Keep historical changelog entries and archived documents at their original versions. A branch name does not define the app version.

Use `npm ci` for locked installs and `npm run build:assets` to restore the approved vendored utility CSS and locked Chart.js assets. Define new styles in `styles.css` or `energy.css`; the historical Tailwind 3 generator/config is retained as provenance only and is not executed. Updates wait for Save and update; drafts and data must save first. Close other Loadnote tabs before applying an update.

## Project map

| Location | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `energy.css` | App shell and shared visual system |
| `app.js` | Startup and remaining dashboard, coaching, program and feature orchestration |
| `src/product/` | Workout, nutrition, navigation, history/progress, drafts, timers and persistence |
| `src/core/`, `src/training/`, `src/coach/` | Shared data rules, training models and coaching |
| `tests/`, `tests/browser/` | Node and desktop/mobile Chromium regressions |
| `docs/` | Current architecture and testing guidance |
| `docs/archive/`, `dev-archive/` | Historical documentation and source |
| `backend/` | Optional coach server; not supplied by static hosting |

Native packaging remains an unsigned local-only beta; see [native beta](docs/native-beta.md), [iOS compilation](docs/ios-cloud-build.md) and [Android compilation](docs/android-cloud-build.md). Archived native instructions are historical, not the current packaging procedure.

## Data and development status

Workout drafts, recovery snapshots, progress-photo binaries and device preferences remain device-local. Signed-in athletes may manually sync the verified structured account/training record through the configured Loadnote backend; GitHub stores app code, not personal training backups. Export JSON before destructive import or upgrade testing. The current data schema is v32, with migrations preserving older supported records. Background sync and simultaneous-tab data coordination remain unimplemented.

See [CHANGELOG.md](CHANGELOG.md) and [architecture](docs/architecture.md). Automated checks are not a public-release sign-off or a comprehensive security audit.

Release v7.0: scannable performed-set review, explicit missing-effort/excluded-target notes, and direct corrections in the existing logger. See [release notes](docs/releases-v7.0.md).
