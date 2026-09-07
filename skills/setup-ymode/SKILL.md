---
name: setup-ymode
description: Configure which models ymode uses per role. Detects the models the host exposes and writes a per-role preferences file that overrides the skill defaults. Use for /setup-ymode, "configure ymode models", or changing ymode's model choices.
---

# Setup ymode

Write `.ymode/preferences.md` at the project root, a per-role file that sets ymode's model per role. The skills read it at task start and fall back to their inline default, `inherit-parent`, when a line is absent, so this is an override layer, not a requirement. Cursor, Claude Code, and Codex read the same file; there is no host-specific include directive.

## Steps

### 1. Detect available models

Enumerate the model slugs you can pass to a subagent through the host's agent tool in this session; that is the dependable source. If the host also exposes a models list (a settings screen, a CLI flag, `~/.codex/config.toml`), prefer it for completeness. If you cannot detect any, ask the user to paste the slugs they have access to. Never write a real slug you have not confirmed is available on this host; a slug from another host does not resolve here. The aliases `inherit-parent` and `auto` are always valid even though they are not detected slugs.

### 2. Load current state

The default role-to-model mapping is the shape shown in step 5 below. If `.ymode/preferences.md` already exists, read it and treat its values as the current choices. Otherwise start from those defaults.

### 3. Map and confirm

Show every role with its current model, marking any real slug not in the detected set as needing a choice. Ask whether to accept as-is or change specific roles, offering the detected models plus `inherit-parent` and `auto` (both mean: this role runs on the parent chat model, which is how users on an automatic model selection stay on it) as the options. Prefer the host's structured question tool over free text. For panel roles (how critics, arena runners, architect runners, interrogate reviewers) the value is a list, and one subagent runs per entry, alias entries included, so the list length sets the count. `arena cross-judge pool` is also a list, but Arena selects one value from it whose model family differs from the parent's when possible. `swarm workers` is the default model for every worker unless a race or comparison assigns another model per arm. Panels get their signal from model diversity, so when the host exposes several models, spread each panel across them.

### 4. Validate

Every real slug written must be in the detected set; `inherit-parent` and `auto` always pass. If a chosen real slug is not available, stop and ask again. A preferences file pointing at a model the user cannot use breaks every delegation that reads it.

### 5. Write the preferences file

Write `.ymode/preferences.md` with one line per role, using the same labels ymode uses. Overwrite the Models block so re-runs stay idempotent, and keep any other section the user added (commit and push conventions, delegation limits). Shape:

```markdown
# ymode preferences

## Models

One line per role. Delete a line to fall back to the skill default, `inherit-parent`.
`inherit-parent` or `auto` as a value: the role runs on the parent chat model (omit the `model` parameter). Alias entries in a panel list still count toward its fan-out.

feature, refactoring: inherit-parent
bug-fix: inherit-parent
perf-issue: inherit-parent
hillclimb: inherit-parent
judgment and prose: inherit-parent
hardest tasks: inherit-parent
how explorer: inherit-parent
how explainer: inherit-parent
how critics: inherit-parent, inherit-parent, inherit-parent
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
