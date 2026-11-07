---
name: how
description: "Use for \"how does X work\", code walkthroughs before changing something, and placement / ownership / layering questions (\"where should this live\", \"which package owns this\", \"is this the right layer\"). Explains subsystem architecture, runtime flow, onboarding mental models. Use why for motivation."
---

# How

Explore the codebase to answer "how does X work?" questions. Produce architectural explanations at the level of a senior engineer onboarding onto a subsystem, enough to build a working mental model, not so much that it reads like annotated source code.

**Platform note.** Tool, subagent, model, driver, and transcript names below are operations, not one host's API. Resolve them for the current host with the [platform guide](../ymode/references/platforms.md).

Resolve worker roles through [model policy](../ymode/references/platforms.md#models). The defaults appear below; an unavailable required model is a reported gap, not a fallback permission.

Every explorer and explainer uses the host's general-purpose subagent type with a read-only assignment. Explorers use the `how explorer` role and explainers use `how explainer`. Choose reasoning effort and speed only from the host's detected capabilities, per the [ymode subagent guidance](../ymode/SKILL.md#subagents). Leave unsupported controls unset.

## 1. Assess complexity

If the scope is ambiguous, state your interpretation and explore. The user can redirect.

- **Simple** (a single module, a small utility, a narrow question such as "how does function X work"): read the relevant code and explain it directly. No subagent is required. Use `references/explainer-prompt.md` as guidance only when it helps. Go to step 4.
- **Complex** (a subsystem spanning multiple files or services, a cross-cutting feature, a full architectural overview): reuse existing grounding and go to step 2. A bounded question can still be explored directly.

When in doubt, take the simple path.

## 2. Explore (complex only)

Use explorers when independent angles add useful coverage or the user requests them. Split broad questions into 2 to 4 distinct angles and launch within host capacity, each with `references/explorer-prompt.md` and its angle filled in. Otherwise read the relevant paths directly.

## 3. Synthesize (complex only)

Synthesize the findings in the lead. When an independent synthesis would add useful confidence or the user requests it, spawn one explainer with `references/explainer-prompt.md` and the findings filled in.

## 4. Present

Check the findings against the actual source and write the answer for the user's question. Preserve useful citations; the explainer's output is a draft, not a response to pass through unchanged.

## Output format

The explanation uses the sections defined in `references/explainer-prompt.md`, dropping any that do not apply: Overview, Key Concepts, How It Works, Where Things Live, Gotchas.

## Models

Use the shared [model policy](../ymode/references/platforms.md#models) for precedence, host capabilities, inheritance, and unavailable required models. The role names and defaults below apply only when no task or project choice overrides them.

- how explorer: `inherit-parent`
- how explainer: `inherit-parent`
