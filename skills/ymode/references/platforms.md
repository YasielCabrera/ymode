# Platform guide

The ymode skills are one tree that Cursor, Claude Code, and Codex load unchanged. The skill text names operations; this guide maps each to the host's tool. Read it once when entering ymode or when a named capability is missing. Respect each tool's own schema. Do not invent an API, run a tool name as a shell command, or flip host feature flags to manufacture a capability. Resolve skill paths relative to the installed file that contains the link; the task repository need not contain this package.

## Operations

| Operation | Cursor | Claude Code | Codex |
| --- | --- | --- | --- |
| Project skills directory | `.cursor/skills/` | `.claude/skills/` | `.agents/skills/` |
| User skills directory | `~/.cursor/skills/` | `~/.claude/skills/` | `~/.agents/skills/`, also `~/.codex/skills/` |
| Installed plugin cache, never edited | `~/.cursor/plugins/cache/` | `~/.claude/plugins/cache/` | `~/.codex/plugins/cache/` |
| Invoke a skill | `/ymode` | `/ymode`; a plugin install may namespace it as `ymode:ymode` | `$ymode`; a plugin install may namespace it |
| Native subagent | `Task` with the controls the host exposes | `Agent` with `run_in_background: false` when the host requires it | `spawn_agent`; use `wait_agent` or completion notifications per the host |
| General-purpose subagent type | `generalPurpose` | `general-purpose` | the default agent |
| Read-only subagent | `readonly: true`, which strips MCP | a read-only `subagent_type` such as `Explore` | say so in the brief; there is no flag |
| Background or cross-provider work | Host delegation tool when available | `delegate_task` when the host provides it | Native workers run concurrently; use `delegate_task` for cross-provider work or settings native workers cannot express |
| Remote worker | `environment: "cloud"`, `cloud_base_branch` | none; isolate writers with a worktree | none; isolate writers with a worktree |
| Ask a fixed-choice question (the question tool) | `AskQuestion` | `AskUserQuestion` | `request_user_input` in plan mode; otherwise `request_user_input_async` when available |
| Todo list | the built-in todo list | `TodoWrite` | `update_plan` |
| PR and CI event subscriptions | the harness's PR and CI subscriptions | none; check live state with `gh pr view` and `gh pr checks` when a subagent reports or the user returns | none; check live state the same way |
| Recurring wake-up | `/loop` when the task requests it | `/loop` when available and requested | Host notifications; scheduled tasks only when requested |
| Standing objective | `/goal` | the objective in the program store's `notes.md`, plus the todolist | the objective in the program store's `notes.md`, plus the todolist |
| Skill-authoring skill | `create-skill` (built-in) | `plugin-dev:skill-development` | `skill-creator` (bundled) |
| CLI or TUI driver skill | `control-cli` (cursor-team-kit) | `run` | the shell; observe the real output |
| UI driver skill | `control-ui` (cursor-team-kit) | `verify` when installed, otherwise project automation | project automation, otherwise a concrete manual check |
| List MCP servers | the available-tools map or the `mcps/` directory | tools prefixed `mcp__<server>__`, or `claude mcp list` | `[mcp_servers]` in `~/.codex/config.toml` |
| Native agent definitions | `agents/` in the plugin: `subagent_type: "yagent"` and `"comment-killer"` | `agents/` in the plugin, same names | none; pass `references/agents/yagent.md` or `references/agents/comment-killer.md` by path in the brief |
| Instructions file | `.cursor/rules/*.mdc`, `AGENTS.md` | `CLAUDE.md` | `AGENTS.md` |
| Transcripts for this workspace | `~/.cursor/projects/<slug>/agent-transcripts/<uuid>/<uuid>.jsonl` | `~/.claude/projects/<encoded-cwd>/<uuid>.jsonl` | `~/.codex/sessions/<yyyy>/<mm>/<dd>/rollout-*.jsonl`, one tree for every workspace |

`<slug>` is the workspace path with the leading slash dropped and each `/` turned into `-`, so `/Users/you/proj` becomes `Users-you-proj`. `<encoded-cwd>` keeps the leading dash, `-Users-you-proj`. Codex records the workspace as `cwd` in each file's first line; filter on it. Read only the current workspace's transcripts. Globbing across other workspaces reads private chats from unrelated projects. Layouts move between releases, so confirm the directory exists before a skill fans out over it.

Load the project root's `AGENTS.local.md` when present and not already included by the host. Claude can import it through `CLAUDE.local.md`; Codex can discover it through a configured fallback. Other harnesses read the same file. Keep one policy rather than per-harness copies.

## Subagents

When a skill names `yagent` or `comment-killer` and the host registered that type, use it. Otherwise use the general-purpose type and pass its portable definition in `references/agents/`. A read-only label describes the assignment; where the host has no flag, put the restriction in the brief. Local workers share this machine, so isolate their outputs. Launch requested workers through the supported route and batch them within actual host capacity.

Use native delegation when the worker uses the current provider, an offered model, and supported settings. Use `delegate_task` when the host requires it for cross-provider work, user-specific settings, background work, or separate checkouts. The host's tool contract wins over the defaults in this table. Do not create a delegated checkout in the shell when the host owns provisioning.

Follow asynchronous `next` instructions. End the turn when completion will wake it; do not poll a running delegate or create a watcher to wait for it. A new delegated review or recheck uses a fresh task when the host requires that. Fix small findings directly rather than delegating their implementation. Launch requested workers within actual capacity, preserving the requested total and coverage.

If delegation is unavailable, do direct work only when independence is not required. Report a missing required reviewer or model as a gap. Repeated lead-only passes do not satisfy independent review. Use lifecycle cleanup tools only when the host actually exposes them.

## Cursor-only features

Automations, Bugbot, and cloud agents exist only in Cursor. On another host, when a step needs one, write one line in the reply, `Skipped on <host>: <step>. <reason>.`, and go on to the next step. Do not stop, ask, or retry. When a later step needs what the skipped step made, leave a named placeholder and name it in that line. Bugbot comments on a GitHub PR are ordinary review threads, so triage them on any host.

## Models

Resolve roles in this order: explicit task choices, the current project's `.ymode/preferences.md`, then the skill's defaults. Most defaults are `inherit-parent`; a skill may specify how to choose an unconfigured panel.

- `auto` and `inherit-parent` preserve the parent's model and settings. Do not reinterpret them as a diversity request.
- Preserve named providers, models, model families, settings, reviewer counts, and rounds. A panel entry is a real requested seat, including an inherited entry.
- Detect supported models and controls from the current host. A slug from another host is not a usable default. Do not invent slugs or change configuration to expose one.
- If a required entry is unavailable or rejected, name the gap and continue independent work. Do not substitute the parent or claim that review gate passed. Change a required choice only under the user's authorization.
- When defaults leave model choice open, diversity helps independent judgment. Repeated generation or coverage can use one model. Report reduced diversity without calling same-model passes a cross-model review.
- Choose effort and speed only through supported controls. Preserve explicit settings. Unsupported controls stay unset.

Use `/setup-ymode` when the user asks to configure persistent role choices. Do not create or rewrite preferences merely to resolve a failed spawn.

## PR lifecycle

Follow the host's required PR linking, watching, and handoff tools. When the host owns waiting, use its watch/unwatch contract instead of a CLI watcher, `/loop`, or polling. Standalone playbook watchers apply only when that host route is absent.

## Verification drivers

A bug fix reproduces on the real surface before the fix and again after. Use the host's driver skill from the table; when none fits the surface, drive the app with the shell or the project's own automation, capture real output or screenshots, and report the coverage gap with a concrete manual check. Compilation is not a bug-fix proof, and a screenshot does not prove an interaction.

## Other clients

Any client that supports Agent Skills can consume the whole `skills/` tree through its documented skills directory (the installer's `--skills-dir` option). OpenCode, Gemini CLI, and Prime Agent are possible targets through this path. Native discovery, delegation, and live execution have not been verified on them for this adaptation; use the sequential fallback where a capability is missing and report it.

## Sources

- [Cursor skills](https://cursor.com/docs/skills)
- [Claude Code skills](https://code.claude.com/docs/en/skills)
- [Codex skills](https://developers.openai.com/codex/skills/)
