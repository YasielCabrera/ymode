---
name: setup-ymode
description: Configure which models ymode uses per role. Detects the models the host exposes and writes a per-role preferences file that overrides the skill defaults. Use for /setup-ymode, "configure ymode models", or changing ymode's model choices.
---

# Setup ymode

Write `.ymode/preferences.md` at the project root. It overrides skill defaults per role. An absent line uses that skill's default, usually `inherit-parent`. Cursor, Claude Code, and Codex read the same file. Follow the shared [model policy](../ymode/references/platforms.md#models).

## Steps

### 1. Detect available models

Enumerate the model slugs you can pass to a subagent through the host's agent tool in this session. That is the dependable source. If the host also exposes a models list (a settings screen, a CLI flag, `~/.codex/config.toml`), prefer it for completeness. If you cannot detect any, ask the user to paste the slugs they have access to. Never write a real slug you have not confirmed is available on this host. A slug from another host does not resolve here. The aliases `inherit-parent` and `auto` are always valid even though they are not detected slugs.

### 2. Load current state

The default role-to-model mapping is the shape shown in step 5 below. If `.ymode/preferences.md` already exists, read it and treat its values as the current choices. Otherwise start from those defaults. A line whose role is not in step 5, such as `how critics`, is from a retired role. Drop it.

### 3. Map and confirm

Show every role with its current model, marking any unavailable real slug as needing a choice. List retired lines removed in step 2. Ask whether to retain the choices or change specific roles, offering actual models plus `inherit-parent` and `auto`. Prefer the host's structured question tool. Panel lists set the reviewer or candidate count, including inherited entries; `arena cross-judge pool` supplies one judge, tried in list order from families other than the parent's, so order it by preference; an `inherit-parent` or `auto` value never judges. `swarm workers` supplies the ordinary worker model. Recommend diversity for judgment panels when choosing defaults, but preserve explicit inherited entries and same-model generation runs.

### 4. Validate

Every real slug written must be in the detected set. `inherit-parent` and `auto` always pass. If a chosen real slug is not available, stop and ask again.

### 5. Write the preferences file

Write `.ymode/preferences.md` with one line per role, using the same labels ymode uses. Overwrite the Models block so re-runs stay idempotent, and keep any other section the user added (commit and push conventions, delegation limits). Shape:

```markdown
# ymode preferences

## Models

One line per role. Delete a line to use the skill's own default.
`inherit-parent` or `auto` as a value: the role runs on the parent chat model (omit the `model` parameter), except in `arena cross-judge pool`, where it never judges. Alias entries in a panel list still count toward its fan-out.

feature, refactoring: inherit-parent
bug-fix: inherit-parent
perf-issue: inherit-parent
hillclimb: inherit-parent
judgment and prose: inherit-parent
hardest tasks: inherit-parent
how explorer: inherit-parent
how explainer: inherit-parent
why investigators: inherit-parent
why synthesizer: inherit-parent
reflect tooling: inherit-parent
reflect judgment, divergent, synthesizer: inherit-parent
arena runners: inherit-parent, inherit-parent, inherit-parent
arena cross-judge pool: inherit-parent
swarm workers: inherit-parent
architect runners: inherit-parent, inherit-parent, inherit-parent
interrogate reviewers: inherit-parent, inherit-parent, inherit-parent
```

### 6. Confirm

Tell the user the file was written and that ymode reads it at the start of each task in this project. Re-running this skill updates it.

### 7. Offer a verification skill (optional)

Check whether the project has a way to drive the real app for proof (a `verify-*` skill, or an existing harness). If not, offer once: "want a project-local verification skill, so agents can drive the app the way a user does and prove changes work? I can generate one with /create-verification-skill." On yes, invoke `/create-verification-skill` (resolves wherever ymode is installed: workspace, user, or plugin). On no, move on without pushing.

### 8. Offer a formal verification skill (optional)

Check whether the project already has a formal verification skill (a project skill that runs a model checker, a proof, or another verifier against the code). If not, offer once: "want a formal verification skill, so agents can prove a key property of your code holds in every case in scope, not only the cases tests reach? I can generate one with /create-formal-verification-skill." On yes, invoke `/create-formal-verification-skill` (resolves wherever ymode is installed: workspace, user, or plugin). On no, move on without pushing.
