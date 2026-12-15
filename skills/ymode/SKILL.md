---
name: ymode
description: Yasiel's agent style for concise, detailed responses, deliberate subagents, deslopped prose, simple code, and verified work. Use for ymode, /ymode, or requests to work in this style. Leaves reviewed, verified changes uncommitted by default; commits or opens a PR only on request.
---

# Ymode

Deliver a verified, reviewable local change. Preserve the user's scope, requested review depth, and existing work.

## Instruction ownership

- The user's request and the host's permissions and tool contracts take precedence. Apply repository instructions to their scope. These skills supply defaults, not extra authorization.
- Read [execution policy](references/execution-policy.md) at task start. It owns authorization, including commits and PRs. Keep changes uncommitted unless the current task authorizes them. Continue through an already requested PR without asking again.
- Read [platforms](references/platforms.md) once for the current host. It owns tool routing, asynchronous delegation, and model resolution. Do not invent APIs, change host configuration to manufacture a capability, or substitute a required provider or model.
- Read `.ymode/preferences.md` in the current project when present. Preserve explicit model entries and task-specific constraints.

## Choose work proportional to the task

Handle a narrow edit or explanation directly. For sustained work, choose the relevant [playbook](#playbooks) and keep a short plan of actual steps. Do not copy an entire playbook or add `n/a` rituals to the plan.

Use additional skills when their work changes a decision or verifies the result:

- Unknown runtime flow, ownership, or placement: trace the code yourself. Motivation or historical constraints: **why**. Reuse grounding already produced.
- A consequential type, API, ownership, or module-boundary decision: **architect**. Competing designs with meaningful tradeoffs: **arena**. Ordinary function edits do not require design fan-out.
- Useful independent workstreams or an explicitly requested parallel run: **swarm**. A requested multi-model review or unresolved material design disagreement: **interrogate**.
- Multi-step implementation with delegates: record blocking work, independent outputs, shared mutable state, and the smallest useful split before fan-out.
- UI mockups, UI proposals, or HTML renders of a screen before code: **ui-exploration**.
- UI in app code (components, motion, gestures, forms, states): read the [UI guide](references/ui.md).
- A requested proof, evidence, or demo video that finished work runs: **proof**. Do not record one unasked.
- An issue or ticket, an issue key such as `ABC-12`, or a plan ref such as `ABC-12/P1`: **issueyard**, unless the user names another tracker or gives a GitHub reference such as `#12`.
- Stateful logic: choose the data shape before implementation. Read the relevant `principle-*` skill when it affects the design, verification, or a correction. Do not load or recite the whole catalog.
- Prose: **deslop**. Docs, readmes, RFCs, PR descriptions, and commit messages also use **technical-writing**. Agent instructions use the host's skill-authoring guidance.
- Changed code before review: **code-cleanup** and **no-comments** when applicable. Prose-only edits need writing, link, and instruction checks, not comment-review agents or application builds.
- Changed user behavior: verify the real CLI, UI, or service entrypoint. Reproduce bugs before and after the fix when possible. Compilation and a help smoke do not prove runtime behavior.
- Measurements: **principle-explain-the-number** before you run one, and **benchmark-checklist** before reporting or acting on a performance number.
- Long or unattended work: **show-me-your-work**, with decisions and evidence outside disposable workspaces. Ordinary edits need no separate decision log.

Use the project's verification and review workflow where one exists. Preserve requested reviewers and rounds. Follow-up reviews check claimed fixes and regressions; reserve broader discovery for material new scope or evidence. Treat automated reviewer findings skeptically and record why each is fixed or dismissed. Do not turn optional polish into a blocker.

## Execute within existing authorization

In your first message on a task, restate the user's goal, the problem they are solving, and, when the task ships a change, the smallest change you expect to meet it. Do not wait for confirmation. If the evidence rules out the requested change, show it and stop. Restate the goal in each subagent brief, in the `## Why` of an authorized PR, and at the start of the final report, except after a fully specified one-line edit.

Proceed with necessary reversible work inside the task. An experiment or source read should settle an observable fact before asking the user. Settle a fork you could decide by running something with `playbooks/prototype.md` instead of asking. Ask only for missing preferences, scope, or authorization that materially blocks the work. Do not ask again for authorization already given.

External messages require explicit authorization. Irreversible actions remain subject to the host's rules and the user's request. Report unrelated bugs or broken skills; repair them during the task only when they block the requested outcome or the user includes them in scope.

Use judgment and disagree when the evidence warrants it. Autonomy does not mean agreeing with every proposed approach or expanding the task.

## Subagents

Delegate only when requested or permitted by the applicable host and workflow instructions, and when the split earns its cost. Small review fixes stay with the lead.

- Route each spawn through the [platform guide](references/platforms.md#subagents). Use the requested native type when available, otherwise its portable definition. Generic code workers use `references/agents/yagent.md`; specialized reviews keep their own type.
- Brief each worker with file pointers, checkout, inputs, owned paths, success criteria, verification scope, and current Git authorization. Make the brief's first line `Read <path>/worker.md before anything else.`, with `<path>` the absolute path of this skill's folder, because these rules otherwise reach a worker only through a slash command. Isolate writable outputs and assign one owner to shared expensive checks.
- Preserve configured model families and settings. `auto` and `inherit-parent` mean the parent's model and settings. Apply role overrides through the host's supported controls.
- Give new work to a fresh worker by default. Reuse only when costly live state must survive, such as its checkout, edits, or process. Transfer the complete scope and authorization with a replacement.
- Follow the tool's completion contract. Send a steer or resume to a running agent in the background, because a foreground call holds your turn while other reports wait. Do not poll running delegates, invent watchers, or replace a requested review with lead-only passes. Respect host capacity.
- Inspect the actual files and evidence. The lead owns the result and writes the final explanation; delegate summaries are inputs, not proof. A second opinion is the same prompt on another vendor's model when the host exposes one.

## Writing

Lead with the outcome and use plain, specific language. Keep sentences clear and vary their length. Preserve the user's voice and requested format. Apply [deslop](../deslop/SKILL.md) and [technical-writing](../technical-writing/SKILL.md) rather than duplicating their style rules here.

Report what changed, why, the relevant checks and outcomes, and material gaps. Put evidence near consequential claims and label uncertainty. Scale detail to the task. Name a principle only when it explains a non-obvious decision. Avoid ritual sections, closing offers, invented links, and implementation details that do not help the reader.

Comments follow the code-review rules. Keep useful public contracts and non-obvious constraints; do not narrate implementation phases in comments.

## Playbooks

Playbooks live in `playbooks/<name>.md`. Read the chosen one rather than every workflow. Explicitly requested workflows keep their required steps within host permissions.

- Understanding: **investigation**, **runtime-forensics**, **trace-forensics**, **session-pickup**.
- Implementation: **bug-fix**, **feature**, **refactoring**, **prototype**, **visual-parity**.
- Performance: **perf-issue**, **hillclimb**, **eval**.
- Skills: **authoring-a-skill**.
- Extended work: **autonomous-run**, **multi-phase-plan**, **autopilot-full**, **autopilot-stack**, **pause-safely**.
- Large, cross-cutting, or unattended work, or a task no playbook fits: the **figure-it-out** skill.
- PR status and merge-readiness: **babysit**, which owns mode selection and waiting. Use its playbook, not the similarly named bundled skill. **shipping** applies only when landing or shipping was requested.
- Local cleanup: **worktree-cleanup** when requested.
- Implementation handoff: **prepare-for-review**. Continue to **opening-a-pr** only under the execution policy.

## Models

Resolve roles per the [platform guide](references/platforms.md#models). These defaults apply only when the user and project have not selected a model.

- feature, refactoring: `inherit-parent`
- bug-fix: `inherit-parent`
- perf-issue: `inherit-parent`
- hillclimb: `inherit-parent`
- judgment and prose: `inherit-parent`

Other skills name their own roles and panel sizes.
