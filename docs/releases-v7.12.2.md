# Loadnote v7.12.2 — Readable workout inputs across phone widths

Version 7.12.2 · unsigned native build 40202 · schema 34.

The existing stacked workout-row layout now covers widths up to 600px. Previously, only screens up to 360px received wider reps/duration, load and RPE fields; the same enlarged-text numeric-entry checks fail at common wider phone sizes. The change reuses the current logger CSS and completion/remove controls.

Synthetic regression cases cover 320, 375, 390, 430, 600, 601 and 768px at 20px root text, both kg/lb and Gym mode on/off. They require enough rendered input space for decimal values, 44px touch height, no page overflow, and exact review/save/reload/history values and record count. Existing draft, Coach, rest and real-worker offline journeys remain required.

This layout change uses existing unit conversion, workout history, RPE and adaptation engines. There is no schema change or migration. Rollback baseline is approved main 808907b8eac8099c25ef897917c491af8899708b, v7.12.1/build40201. Keep the known-good main and current origin until review and all merged-release publication gates pass.

The required audit also exposed newly reported build-tool dependencies. The lockfile updates cross-spawn to 7.1.2 and minimatch to 11.0.10; the existing rimraf/glob override advances to 14.0.7, and a Capacitor CLI scoped tar override selects 8.0.5. All current release workflows already use Node22, required by tar8. The browser payload does not bundle these CLI dependencies. A compatibility regression runs Capacitor's actual extraction helper on both shipped Android/iOS template archives. The complete audit, native builds and emulator gates remain required; no advisory suppression or dependency-audit bypass is added.

Validation is pending the complete Node/static/package/native-source/beta/release checks and exact-head browser/native/emulator/security CI. The baseline failing reproduction is retained in PR #282; tracker #281 records actual evidence and final readiness. Physical-device acceptance and real hosted-service activation remain separate resource limits. No native signing/distribution or candidate publication is authorized.
