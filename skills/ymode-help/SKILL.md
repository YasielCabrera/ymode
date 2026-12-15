---
name: ymode-help
description: Explain ymode's skills, installation, model preferences, and workflow choices. Use for /ymode-help or an explicit request for help with ymode.
---

# Ymode help

Answer the user's question about ymode. Read the relevant skill before recommending it. Use the installed files as the source of truth, since a published copy may predate local changes. Give at most one example prompt, then link the instruction that answers the question.

## Installation and models

Ymode supports Cursor, Claude Code, and Codex through the same skills tree. The [platform guide](../ymode/references/platforms.md) maps invocation, delegation, questions, drivers, and installed paths. Installation instructions live in the repository's [README](https://github.com/YasielCabrera/ymode#install).

Start a task with `/ymode` in Cursor or Claude Code, or `$ymode` in Codex. Plugin installs may namespace the command. Keep the mode active through the host's supported mechanism, or invoke it again for a new task. Describe a task to select a playbook; a playbook has no separate slash command.

[`setup-ymode`](../setup-ymode/SKILL.md) writes project model choices into `.ymode/preferences.md`. Missing roles default to `inherit-parent`. A model must be available on the current host. Do not suggest Cursor model slugs, global rules, or configuration changes to another host. If preferences are absent, explain the defaults and offer setup only when the user wants different choices. Setup also offers once each to generate a verification skill and a formal verification skill, unless the project already has one.

## Select a workflow

| The user wants to | Read |
| --- | --- |
| Implement, fix, or refactor a task | [ymode](../ymode/SKILL.md) |
| Restate the goal and problem | [in-your-own-words](../in-your-own-words/SKILL.md) |
| Rewrite a prompt deeper, not bigger, before sending it | [sharpen](../sharpen/SKILL.md) |
| Learn the expert words for what you are building, borrowed from neighboring fields too, and rewrite the description with them | [reframe](../reframe/SKILL.md) |
| Understand current behavior or ownership | [how](../how/SKILL.md) |
| Investigate a design decision or a number | [why](../why/SKILL.md) |
| Understand a subsystem plainly | [teach](../teach/SKILL.md) |
| Recover work from previous conversations | [recall](../recall/SKILL.md) |
| Catch up on this conversation, as text and visuals or as a short video | [ketchup](../ketchup/SKILL.md) or [ketchup-video](../ketchup-video/SKILL.md) |
| Settle types and module boundaries | [architect](../architect/SKILL.md) |
| Propose UI designs as clickable mockups that match the app | [ui-exploration](../ui-exploration/SKILL.md) |
| Build or fix UI motion, gestures, and component feel with Emil Kowalski's skills | [UI guide](../ymode/references/ui.md) |
| Show finished work running, case by case, in an annotated video | [proof](../proof/SKILL.md) |
| Read, plan, create, or work on Issueyard issues and keep their status current | [issueyard](../issueyard/SKILL.md) |
| Compare implementations or parallel research | [arena](../arena/SKILL.md) or [swarm](../swarm/SKILL.md) |
| Review a diff or its effects elsewhere | [interrogate](../interrogate/SKILL.md) or [blast-radius](../blast-radius/SKILL.md) |
| Vet a measured performance claim | [benchmark-checklist](../benchmark-checklist/SKILL.md) |
| Enforce a recurring correction | [correct](../correct/SKILL.md) |
| Audit agent-facing prose, encode enforceable rules as checks, and prune the rest by blinded ablation | [no-prose](../no-prose/SKILL.md) |
| Clean prose or code | [deslop](../deslop/SKILL.md) or [code-cleanup](../code-cleanup/SKILL.md) |
| Create or maintain live verification | [create-verification-skill](../create-verification-skill/SKILL.md) or [maintain-verification-skill](../maintain-verification-skill/SKILL.md) |
| Prove a race, invariant, or other property tests rarely reach, or bring that proof back in line after the code changed | [create-formal-verification-skill](../create-formal-verification-skill/SKILL.md) or [maintain-formal-verification-skill](../maintain-formal-verification-skill/SKILL.md) |
| Show a TLA+ model or a Lean 4 proof as Mermaid charts, with the shortest path to each rule break or unproven gap | [statechart](../statechart/SKILL.md) |
| Capture working preferences or session lessons | [automate-me](../automate-me/SKILL.md) or [reflect](../reflect/SKILL.md) |

For a skill omitted from the table, inspect its installed frontmatter and route by its description. The [prompting notes](references/prompting.md) and [recipes](references/recipes.md) provide examples.

## Plans, PRs, and autonomy

The [execution policy](../ymode/references/execution-policy.md) governs every workflow, helper, and checkpoint. Ordinary implementation, overnight work, and autonomy produce a reviewed, verified, uncommitted local change through [Prepare for review](../ymode/playbooks/prepare-for-review.md).

A commit request authorizes local commits. A PR request authorizes the task's commits and required push. Merging needs its own request. Working on an existing PR does not authorize commits or another PR. Never propose a routine commit or PR offer at handoff.

For plans spanning phases, use the [Multi-phase plan](../ymode/playbooks/multi-phase-plan.md) playbook. A plan request produces the plan and stops; it does not start implementation or authorize publication.

For PR status or repair requests, ymode routes through its [Babysit](../ymode/playbooks/babysit.md) playbook. Landing uses [Shipping](../ymode/playbooks/shipping.md) only when requested. Queues that may merge use [Autopilot-full](../ymode/playbooks/autopilot-full.md). Queues the operator lands use [Autopilot-stack](../ymode/playbooks/autopilot-stack.md), which is Autopilot-full without the merge. Their publication steps remain conditional on the execution policy.

## Troubleshoot a run

- If a model choice had no effect, inspect this project's preferences and the current host's available models. Ymode reads preferences at task start.
- If parallel agents overwrite work, give each writer an isolated checkout and integrate their changes at the lead.
- If an overnight run finishes no work, define a checkable exit condition and inspect side effects rather than status text.
- If a reply claims success from compilation alone, require the actual command, user flow, stored value, or profile.
- If a skill path is missing, resolve it from the installed package. The task repository need not contain ymode.
- If a skill is broken, preserve the requested scope and report unrelated repairs at handoff. Publication requires the user's request.

Apply [deslop](../deslop/SKILL.md) to the answer. Keep prose cleanup distinct from [code-cleanup](../code-cleanup/SKILL.md).
