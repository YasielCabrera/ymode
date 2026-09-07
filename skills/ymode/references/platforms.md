# Platform guide

The ymode skills are one tree that Cursor, Claude Code, and Codex load unchanged. The skill text names operations; this guide maps each to the host's tool. Read it once when entering ymode or when a named capability is missing. Respect each tool's own schema. Do not invent an API, run a tool name as a shell command, or flip host feature flags to manufacture a capability. Resolve skill paths relative to the installed file that contains the link; the task repository need not contain this package.

## Operations

| Operation | Cursor | Claude Code | Codex |
| --- | --- | --- | --- |
| Project skills directory | `.cursor/skills/` | `.claude/skills/` | `.agents/skills/` |
| User skills directory | `~/.cursor/skills/` | `~/.claude/skills/` | `~/.agents/skills/`, also `~/.codex/skills/` |
| Invoke a skill | `/ymode` | `/ymode`; a plugin install may namespace it as `ymode:ymode` | `$ymode`; a plugin install may namespace it |
| Spawn a subagent (the agent tool) | `Task` with `subagent_type`, `model`, `readonly`, `environment`, `run_in_background` | `Agent` with `subagent_type`, `model`, `run_in_background` | `spawn_agent`, then `wait_agent` and `close_agent`; needs `multi_agent = true` under `[features]` in `~/.codex/config.toml` |
| General-purpose subagent type | `generalPurpose` | `general-purpose` | the default agent |
| Read-only subagent | `readonly: true`, which strips MCP | a read-only `subagent_type` such as `Explore` | say so in the brief; there is no flag |
| Background subagent | `run_in_background: true` | `run_in_background: true` | every `spawn_agent` already runs concurrently |
| Remote worker | `environment: "cloud"`, `cloud_base_branch` | none; isolate writers with a worktree | none; isolate writers with a worktree |
| Ask a fixed-choice question (the question tool) | `AskQuestion` | `AskUserQuestion` | `request_user_input` in plan mode, otherwise plain text |
| Todo list | the built-in todo list | `TodoWrite` | `update_plan` |
| Recurring wake-up | `/loop` (built-in) | `/loop` skill | none; a monitored sleep that emits an output sentinel, or a scheduled task |
| Standing objective | `/goal` | the standing-orders file plus the todolist | the standing-orders file plus the todolist |
| Skill-authoring skill | `create-skill` (built-in) | `plugin-dev:skill-development` | `skill-creator` (bundled) |
| CLI or TUI driver skill | `control-cli` (cursor-team-kit) | `run` | the shell; observe the real output |
| UI driver skill | `control-ui` (cursor-team-kit) | `verify` when installed, otherwise project automation | project automation, otherwise a concrete manual check |
| List MCP servers | the available-tools map or the `mcps/` directory | tools prefixed `mcp__<server>__`, or `claude mcp list` | `[mcp_servers]` in `~/.codex/config.toml` |
| Native agent definitions | `agents/` in the plugin: `subagent_type: "yagent"` and `"comment-killer"` | `agents/` in the plugin, same names | none; pass `references/agents/yagent.md` or `references/agents/comment-killer.md` by path in the brief |
| Instructions file | `.cursor/rules/*.mdc`, `AGENTS.md` | `CLAUDE.md` | `AGENTS.md` |
| Transcripts for this workspace | `~/.cursor/projects/<slug>/agent-transcripts/<uuid>/<uuid>.jsonl` | `~/.claude/projects/<encoded-cwd>/<uuid>.jsonl` | `~/.codex/sessions/<yyyy>/<mm>/<dd>/rollout-*.jsonl`, one tree for every workspace |

`<slug>` is the workspace path with the leading slash dropped and each `/` turned into `-`, so `/Users/you/proj` becomes `Users-you-proj`. `<encoded-cwd>` keeps the leading dash, `-Users-you-proj`. Codex records the workspace as `cwd` in each file's first line; filter on it. Read only the current workspace's transcripts. Globbing across other workspaces reads private chats from unrelated projects. Layouts move between releases, so confirm the directory exists before a skill fans out over it.

## Subagents

When a skill says `subagent_type: "yagent"` or `"comment-killer"` and the host registered the plugin's `agents/`, use that type. On a skills-only install or on Codex, spawn the general-purpose type and tell it to read the portable definition in `references/agents/` in full first. A `readonly` or `read-only` label in a skill describes the assignment; where the host has no such flag, state it in the brief. Subagents on Claude Code and Codex run on this machine, so the fan-out playbooks isolate writers with worktrees rather than remote environments. A skill that spawns N subagents in one message means N agent-tool calls in one response.

When the host exposes no agent tool, run the skill's steps sequentially in the lead and say so in the reply. A panel run as repeated passes on one agent is not independent review; the verdict names that limit.

## Models

Every role starts at `inherit-parent`, the active session's model, and `.ymode/preferences.md` at the project root overrides roles per project (see `/setup-ymode`). Model slugs belong to one host; a Cursor slug does not resolve on Claude Code or Codex, so never copy another host's defaults into the file. Panels (`arena`, `architect`, `interrogate`, `how` critics, `reflect`) get their signal from model diversity: spread them across the distinct models the host exposes, and when only one is reachable, vary reasoning effort where the host allows it and say in the output that diversity was reduced.

## Verification drivers

A bug fix reproduces on the real surface before the fix and again after. Use the host's driver skill from the table; when none fits the surface, drive the app with the shell or the project's own automation, capture real output or screenshots, and report the coverage gap with a concrete manual check. Compilation is not a bug-fix proof, and a screenshot does not prove an interaction.

## Other clients

Any client that supports Agent Skills can consume the whole `skills/` tree through its documented skills directory (the installer's `--skills-dir` option). OpenCode, Gemini CLI, and Prime Agent are possible targets through this path. Native discovery, delegation, and live execution have not been verified on them for this adaptation; use the sequential fallback where a capability is missing and report it.

## Sources

- [Cursor skills](https://cursor.com/docs/skills)
- [Claude Code skills](https://code.claude.com/docs/en/skills)
- [Codex skills](https://developers.openai.com/codex/skills/)
