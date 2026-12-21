# Loadnote v7.19.0 — Offline Coach training conversation

Version 7.19.0 · unsigned native build 40222.

## What changed

- Ask what you lifted today and what to consider next time in one message.
- Follow up naturally with a specific load increase or reduction, a proposed target, a question about keeping the weight, or “Why?” after a progression discussion. Correct the movement explicitly without restarting.
- Resolve an exact saved exercise or a confirmed competition mapping and read corrected workout history on each turn. A missing session, missing RPE, unmarked completion or unclear movement remains uncertain. Comparable examples require explicitly completed positive-load sets at matching reps and actual RPE on different days.
- Use a bounded window of user conversation turns to infer the reference; assistant assertions do not supply facts. Unrelated topics, health questions and conversation clearing reset the reference.
- All responses are deterministic, read-only, available offline without a model download, and do not change the logger, saved history or reviewed plan. Exact evidence remains separate from optional generative conversation.

## Scope and validation

The new route is intentionally limited to saved lift history and common next-session load questions. It is not unrestricted natural-language reasoning, an autonomous progression engine, or a new general-purpose model. Review planned phase, targets and recovery before changing training.

Regression coverage: the demo's compound question and five-pound follow-up, current corrected evidence, exact lift identity and explicit corrections, matching effort, missing data, unit handling, reset and safety boundaries, and immutability. Browser coverage checks a shared conversation, an offline follow-up, current evidence and no data writes.

Rollback baseline: v7.18.10; no storage schema change.
