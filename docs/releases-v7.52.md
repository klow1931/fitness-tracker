# Loadnote v7.52.0 — Corroborated individual set and text reading

Version 7.52.0 · unsigned native build 40255.

## What changes

A third independently initialized convolutional sequence reader uses wider layers and a fresh 24,000-line synthetic training batch, combining varied fonts, compression, small text, antialiasing, and short/long numeric groups. Both earlier model families remain intact; the extra reader works only on flagged physical cells and does not replace earlier complete-line proposals. The third packed model is approximately 141 KB, bundled offline.

A candidate must be corroborated across independent model families. For comma-delimited groups with a set count already corroborated by two direct OCR reads, compare individual set tokens and aligned digit slots; preserve the exact delimiter count, token length/non-digit layout for digit-level comparisons, visible syntax, and prior uncorroborated portions. No values are derived from prescriptions, adjacent cells, past sessions, or a dictionary. A single conflicting OCR operator can be discounted only when all three models and an exact separate OCR/glyph reading corroborate a complete candidate; explicit operators in the previous proposal or two physical readings stay protected.

When the full-sheet reading alone contains one inconsistent percentage sign and isolated physical reads disagree, a separate conservative route requires a valid three-or-more-entry numeric list, no percentage/effort/unit/note in any isolated view, no matching wide percentage number, three-model high-confidence agreement, and a strong separate glyph path. The proposal retains punctuation/notation structure and must still be reviewed. This does not convert explicitly observed percentages into weights.

Text notes remain separate from numeric-only models. A bounded unconstrained reread offers a complete note only if two differently rendered physical views agree at high confidence with an existing exact whole-note OCR alternative, retaining explicit markers. It never completes a clipped word from repetition or guesses missing text.

All new proposals are **Consensus detail read** or **Text detail read** review options, not confirmed performed data. Prior choices, blank cells and cropped tails remain protected. The third model is capped at 100 eligible cells / 22 seconds; text rereads at 12 cells / 18 seconds. Failure or timeout retains earlier review choices. No external requests, additional runtime download, account or saved-data migration.

## Verification

The optional trainer `scripts/train-screenshot-lines.py` uses CPU PyTorch on synthetic random values only. Seed 754, 24,000 lines and 1,600 synthetic validation lines, 17 epochs; best validation at epoch 16 (89.0% exact greedy line accuracy on mixed harder rendering). Selection was based on synthetic validation, not private photos. No user training data was used to train any model.

On 360 independent synthetic crops, the new numeric pass recovered 15 additional unanimous-corruption proposals, five additional conflicting-digit proposals and two additional missing-separator proposals beyond the previous readers. Five already-incorrect proposals remained incorrect after replacement; no previously correct first proposal was lost by the new pass in these tests. In 106 numeric-list crops with a single injected false operator, 53 additional correct values were recovered; two corroborating operator reads and an existing explicit operator were preserved. In 84 independent numeric-list crops with a mismatching full-sheet percent artifact, 24 additional exact corrections and zero wrong replacements were made; actual-cell percentages and matching wide percentage numbers blocked proposals. On 60 independently generated real percentage-bearing rasters with simulated OCR missing the percent sign, the third reader abstained in all cases. These are controlled synthetic tests, not a general accuracy guarantee.

## Private three-photo acceptance benchmark

Fresh mobile Chromium reads of the three private screenshots reproduced the merged v7.51 baseline 234/265 (88.3%), then v7.52 reached **240/265 (90.6%)** exact populated first proposals: 86/96, 104/114 and 50/55. Six additional exact cells, zero previously correct cells lost, all five new numeric proposals and the one new text-note proposal exact. Two further exact whole-cell alternatives and two more recoverable set-by-set; 21 still need some typing (24 in v7.51). All 25 remaining wrong first proposals received an individual review flag. All 95 fully visible rows and 115 true blank week cells were preserved. The cropped-tail acknowledgment stayed unchecked. No saved workouts, programs, scheduled sessions, external requests or browser errors. Captured final readings recombined to exactly the browser grid and unchanged v7.51 proposals. The current-program source sheet had three entries added after the photographed snapshot; its exact visible 55 populated/73 blank reference was restored from the original photo, not later values. This is not accuracy on arbitrary images or physical iPhone acceptance.

55 screenshot unit tests, 11 targeted mobile Chromium journeys and three targeted desktop Chromium journeys, including the actual synthetic pixel consensus and direct-note review paths. Full local regression, syntax, release hash, mobile bundle, unsigned native source and beta checks, and dependency audit (zero vulnerabilities at verification time). GitHub native compilation and WebKit checks remain separate; no physical phone or signed build claim.

## Rollback

v7.51.0 (build 40254). The app remains local-first; no stored workout migration. No private screenshots, raw OCR, or user source values are included in the repository.
