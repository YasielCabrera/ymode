---
name: arena
description: "Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
---

# Arena

**Platform note.** Tool, subagent, model, driver, and transcript names below are operations, not one host's API. Resolve them for the current host with the [platform guide](../ymode/references/platforms.md).

Open a todolist with one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify) before launching anything.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.
3. Pick the runners from the task's explicit choices, then `arena runners` in `.ymode/preferences.md`, then [Models](#models). Follow the shared [model policy](../ymode/references/platforms.md#models); a rejected required entry is a gap, not permission to replace its seat. Repeated generation may use one model. Preserve requested model diversity and use only supported effort and speed controls.
4. Give each candidate its own output location (a git worktree where possible, otherwise `/tmp/arena-<slug>/candidate-<n>/`), per the **separate-before-serializing-shared-state** principle skill.

## Phase B: Fan out

Launch the selected candidates through the [platform delegation route](../ymode/references/platforms.md#subagents), within host capacity. Give each the task, shared grounding, its output path, and a short rationale covering considered and rejected alternatives. Follow the host's completion contract.

If a candidate produces no output, proceed with N-1 and note the dropout.

## Phase C: Cross-judge

After all Phase B candidates complete, choose the judge from the task's explicit choices, then the `arena cross-judge pool` line in `.ymode/preferences.md`, then the default in [Models](#models). A family is one vendor's model line, such as Claude, GPT, or Grok. When the pool has no entry from another family, as with the default `inherit-parent`, choose a model the host exposes from a family other than the parent's. Spawn one read-only judge subagent. The judge is never from the parent's model family. Try only the entries from another family, in pool order. An `auto` or `inherit-parent` entry is the parent model, so it never judges. If the agent tool rejects an entry, move to the next one. If no entry from another family runs, skip the judge, pick the base alone in Phase D, and say so. If you do not know the parent's model, try the pool's real models in pool order and say that the family check did not run. The judge sees the rubric and the candidates by path label, scores each criterion, and recommends a base with rationale. It runs in parallel with your reading in Phase D. Don't spawn it while candidates are still writing.

## Phase D: Pick a base

Read every candidate end to end before picking. Score each against the rubric criterion by criterion, not on holistic feel, and compare with the cross-judge when Phase C ran one. Agreement on the base confirms the pick. Disagreement means one of you is biased or the rubric was ambiguous. Read both rationales before deciding.

Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the cleaner boundary or smaller API, per the Laziness Protocol.

## Phase E: Graft

Walk each losing candidate once more for what is worth porting into the base, usually one or two things per candidate, not most of it. Fold each graft in by hand, per the **redesign-from-first-principles** principle skill, so the result stays coherent under one mental model. Don't paste mechanically.

If the candidates converge on one shape, that is strong agreement. Note it and ship the consensus shape. No graft is needed. If they wildly diverge, Phase A was under-specified. Reframe and re-run rather than averaging the divergence.

## Phase F: Verify

Verify the synthesized artifact like any other output, per the **prove-it-works** principle skill. If verification finds a problem the arena missed, either Phase A was wrong (re-frame and re-run) or a candidate caught it and you missed the graft (go back to Phase E). Don't paper over it.

## Outputs

One synthesized artifact, with a short synthesis note alongside naming the base and why, the cross-judge's verdict or that Phase C skipped the judge, each graft with its source candidate, what was rejected and why, any convergence or dropouts, and the verification result.

## Models

Use the shared [model policy](../ymode/references/platforms.md#models) for precedence, host capabilities, inheritance, and unavailable required models. The role names and defaults below apply only when no task or project choice overrides them.

- arena runners: three entries, `inherit-parent` each
- arena cross-judge pool: `inherit-parent`
