# Execution policy

This policy applies to every ymode skill, playbook, and helper. The user's instructions and the host's permissions come first. This policy takes precedence over Git steps in those workflows. A workflow step cannot grant itself authority to commit, publish, or merge.

## Task scope

Proceed with necessary reversible work inside the authorized task. A request to implement does not authorize unrelated fixes, external messages, deployments, or destructive actions. External messages need explicit authorization. Keep existing authorization in force instead of asking again.

## PRs are opt-in

The deliverable of an implementation task is a reviewed, verified local change, handed back through the [Prepare for review](../playbooks/prepare-for-review.md) playbook. Open a PR only when the user asked for one in this task. Both forms count: "implement this and open a PR" in the initial request, and "open a PR for this" after a handoff. Once given, the request stands for the rest of the task. Do not ask again, and do not open a draft PR as a substitute for asking. An explicit stop before PR creation revokes it, and it does not carry over to unrelated later work.

These do not request a PR: fix a bug, add a feature, refactor, prepare or clean up changes, run until done, work overnight, or run a program playbook whose request names only the work. Autopilot and Orchestrate open PRs because their requests name a queue of PRs or say to open them; without that, they build and verify branches and stop at the handoff.

Opening a PR does not authorize merging. Babysitting an existing PR authorizes neither a new PR nor a merge. Merge, land, ship, deploy, and force-push are their own requests. If "ship it" could mean open a PR or merge one, settle which before publishing. Read-only requests, an investigation or a PR status check, change nothing.

## Git

Leave changes uncommitted by default. Commit only when the user explicitly asks to commit the changes or create a PR in this task. A commit request authorizes local commits only. A PR request authorizes the task branch, the commits, and the push that PR needs. Authorization lasts for this task unless revoked. An explicit no-commit instruction takes precedence. Approval to implement, autonomy, project conventions, and an existing PR do not authorize commits.

Workflow instructions to create or rewrite commits, including checkpoint commits, require that authorization even when phrased as mandatory. Without it, preserve edits and new files on disk and use patches or file copies for checkpoints and handoffs, including helpers. Complete local verification and stop at the handoff when further progress requires unauthorized Git actions.

Push only when the user requests a push or a PR for this task. Project conventions choose style, not publication authority. Never rewrite shared history, reset a dirty workspace to get a clean branch, or initialize a repository just to satisfy a playbook. Use a worktree when isolation is needed. A reviewed uncommitted diff can be PR-ready before it is committed.

Keep a proposed PR title and body local until the PR is requested. Unrelated bugs and broken skills found on the way go in the handoff. Fix them when they block the requested result or the user widens the scope, on their own branch, and in their own PR only when the task's request included PRs.

## Helpers

A helper (a `yagent` subagent, a swarm worker, an autopilot owner) receives its scope, file ownership, success criteria, and the current commit and PR authorization in its brief. Missing authorization means no commits or PR. It returns its worktree path, changed files including untracked files, and evidence to the lead and does not publish on its own. The exception is a program playbook whose request included the PRs. There each owner opens its PR as the playbook says and may publish a rebase of its own branch with `git push --force-with-lease`, never on a shared branch. An owner never merges, unless it is an Autopilot-full or Orchestrate owner and the request explicitly asked for merging. Then it merges only after the clean verdict its playbook requires: the root's, per step 5 of [Autopilot-full](../playbooks/autopilot-full.md), or the non-author verifier's pass at the current head, per [Orchestrate](../playbooks/orchestrate.md). The lead reviews the actual diff and performs the authorized publication.

## Verification and prose

Prepare for review checks the whole task diff, including untracked files. Run checks required for the changed artifact and repeat a bug's reproduction. A blocked check is reported, not passed. Prose uses [deslop](../../deslop/SKILL.md); changed code uses [code-cleanup](../../code-cleanup/SKILL.md) and [no-comments](../../no-comments/SKILL.md) when applicable. Instruction edits need relevant link, metadata, and behavior checks, not unrelated application builds.

## Preferences

`.ymode/preferences.md` at the project root, written by [setup-ymode](../../setup-ymode/SKILL.md), holds per-role model lines and any project conventions for commits and pushes. Read it at task start when it exists. Do not read unrelated projects' preferences or change host-wide configuration unless the task includes that configuration.
