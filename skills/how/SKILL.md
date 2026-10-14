---
name: how
description: "Use for \"how does X work\", code walkthroughs before changing something, and placement / ownership / layering questions (\"where should this live\", \"which package owns this\", \"is this the right layer\"). Explains subsystem architecture, runtime flow, onboarding mental models. Use why for motivation."
---

# How

Explore the codebase to answer "how does X work?" questions. Produce architectural explanations at the level of a senior engineer onboarding onto a subsystem, enough to build a working mental model, not so much that it reads like annotated source code.

**Platform note.** Tool, subagent, model, driver, and transcript names below are operations, not one host's API. Resolve them for the current host with the [platform guide](../ymode/references/platforms.md).

Each spawn below names a role line in `.ymode/preferences.md` and a default in [Models](#models). Set `model` to that line's value, or to the default if the file or the line is missing. Leave `model` unset when the value is `auto` or `inherit-parent`. If the agent tool rejects a configured slug, run that role on `inherit-parent` and say so.

Every explorer and explainer uses the host's general-purpose subagent type with a read-only assignment. Explorers use the `how explorer` role and explainers use `how explainer`. Choose reasoning effort and speed only from the host's detected capabilities, per the [ymode subagent guidance](../ymode/SKILL.md#subagents). Leave unsupported controls unset.

## 1. Assess complexity

If the scope is ambiguous, state your interpretation and explore. The user can redirect.

- **Simple** (a single module, a small utility, a narrow question such as "how does function X work"): no explorers. Spawn one explainer that explores and explains in one pass, built from `references/explainer-prompt.md` without the explorer-findings section. Go to step 4.
- **Complex** (a subsystem spanning multiple files or services, a cross-cutting feature, a full architectural overview): go to step 2.

When in doubt, take the simple path.

## 2. Explore (complex only)

Decompose the question into 2 to 4 angles, each a distinct slice of the subsystem. Spawn all explorers in a single message, each with `references/explorer-prompt.md` and its angle filled in.

## 3. Synthesize (complex only)

Once all explorers have returned, spawn one explainer with `references/explainer-prompt.md` and every explorer's findings filled in.

## 4. Present

Present the explainer's output. Light edits for clarity or context from the conversation are fine. Do not substantially rewrite it.

## Output format

The explanation uses the sections defined in `references/explainer-prompt.md`, dropping any that do not apply: Overview, Key Concepts, How It Works, Where Things Live, Gotchas.

## Models

Every role defaults to `inherit-parent`, the active session's model. A matching role line in `.ymode/preferences.md` at the project root overrides it at runtime; see `/setup-ymode`. Model slugs are host-specific, so never hardcode another host's.

- how explorer: `inherit-parent`
- how explainer: `inherit-parent`
