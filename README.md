# Ymode

Ymode is a set of Agent Skills for Cursor, Claude Code, and Codex. It implements a requested change, reviews and verifies it, and hands the result back to you. It creates a PR only when you ask for one as part of the task.

The package contains 52 skills: the `ymode` entry point, 30 supporting skills, and 21 engineering principles. The entry point and every playbook follow one shared [execution policy](skills/ymode/references/execution-policy.md) that keeps PR creation opt-in, and one [platform guide](skills/ymode/references/platforms.md) that maps the skills' operations (the agent tool, the question tool, `/loop`, driver skills, transcripts, models) to Cursor, Claude Code, and Codex. The skill bodies are pstack's, with Cursor-only names replaced by those operations.

## What to expect

- "Fix this bug" ends with reviewed, verified local changes.
- "Implement this and create a PR" includes the branch, commits, push, and PR for that task, without asking again.
- "Create a PR for these changes" rechecks the current diff and reuses verification that is still valid.
- "Check this PR" is a single read-only status pass.
- "Keep working until done" keeps the PR boundary in place.

Helper agents receive bounded assignments and return their work to the lead; only the lead publishes. Small tasks run directly. When delegation is unavailable, the lead works sequentially and says so in the handoff. Models inherit the active session unless you configure an available alternative.

Pushes and PRs follow your explicit request or established project instructions; local commits on the task branch are ordinary reversible work. A local diff can be ready for a PR before it is committed. Monitoring, merging, and deploying are separate actions.

The package installs no session-start hook, schedule, or global configuration.

## Requirements

| Purpose | Requirement |
| --- | --- |
| Install with `install.sh` | Bash 3.2 or newer (macOS, Linux, WSL, Git Bash). Bun or Node.js 22.18 or newer only for the Codex plugin build |
| Package tools, validation, and tests | Bun; run `bun install --frozen-lockfile` in this directory for the typecheck |
| Optional PR watcher and coordination helpers | Bun; run `bun install --frozen-lockfile` in `skills/ymode/scripts` |
| GitHub operations from skills | An authenticated `gh` CLI |

## Install

Keep this package in a stable location; every install points back into it. From this directory run:

```sh
./install.sh
```

The script detects the operating system and the harnesses on the machine, lets you pick the ones to install into, asks whether to install for your user or for one project, shows the plan, and asks for confirmation. Re-running it updates an existing install. Add `--dry-run` to print every command and link without changing anything.

For scripts and CI, pass the choices as flags:

```sh
./install.sh --harness claude cursor codex --yes
./install.sh --project /path/to/project --harness claude --yes
./install.sh --uninstall --harness cursor
```

### User-level install

| Harness | What the script does | Afterwards |
| --- | --- | --- |
| Claude Code | Registers this directory as a local marketplace, declared in `.claude-plugin/marketplace.json`, then runs `claude plugin install ymode@ymode`. Claude Code copies the package into its plugin cache, including `skills/ymode/scripts/node_modules` when present. | Restart Claude Code or run `/reload-plugins`, then use `/ymode:ymode` |
| Cursor | Symlinks this directory to `~/.cursor/plugins/local/ymode`, the documented location for local plugins. | Restart Cursor or run **Developer: Reload Window**, then check Customize → Plugins |
| Codex | Builds the Codex plugin with `tools/build-codex.ts` into `~/.local/share/ymode/codex-marketplace` (or `$XDG_DATA_HOME/ymode`, or `--data-dir`), registers that directory with `codex plugin marketplace add`, and runs `codex plugin add ymode@ymode`. | Start a new thread, then use `$ymode` |

`./install.sh --uninstall` reverses these steps and removes only links and files the installer created.

Claude Code refreshes a cached plugin only when `version` in `.claude-plugin/plugin.json` changes. After editing skills, bump the version in the three client manifests (`tools/validate.ts` requires them to match) and re-run the installer, or test edits live with `claude --plugin-dir /path/to/ymode`. A re-run at an unchanged version compares Claude Code's cached copy with this directory and warns when they differ. Codex gets a fresh build on every run; Cursor reads the symlink directly.

The Codex build runs under `bun`, or under `node` 22.18 or newer, which runs TypeScript directly. When the `claude` or `codex` CLI is not on `PATH`, or neither runtime exists, the script links the skills into that harness's user skills directory (`~/.claude/skills`, `~/.cursor/skills`, `~/.codex/skills`) instead and says why. It never installs both the plugin and the standalone skills into one harness: leftover skill links are removed before a plugin install, after confirmation.

### Project install

With `--project`, or by choosing a project interactively, the script links every skill into `.claude/skills`, `.cursor/skills`, and `.agents/skills` in that project. It checks all destinations before writing, leaves existing conflicting skills in place, and treats links that already point here as installed. Linking the complete tree keeps sibling references, agent prompts, and scripts reachable. These locations follow the [Cursor](https://cursor.com/docs/skills), [Claude Code](https://code.claude.com/docs/en/skills), and [Codex](https://developers.openai.com/codex/skills/) skills documentation.

`tools/install.ts` performs the same project install from TypeScript, and can target any Agent Skills client or a user-level skills directory directly:

```sh
bun tools/install.ts --project /path/to/project --harness cursor claude codex --apply
bun tools/install.ts --skills-dir /path/to/client/skills --apply
```

Without `--apply` it only reports what it would link. OpenCode, Gemini CLI, and Prime Agent can load the tree through their documented skills directories. Their live behavior has not been verified. The [platform guide](skills/ymode/references/platforms.md) lists the capability fallbacks.

## Use

Invoke `/ymode` in Cursor or Claude Code, or `$ymode` in Codex, then describe the task. A plugin install may namespace the entry as `ymode:ymode`; use the name the client shows. Reload skill discovery if a new entry does not appear. Do not install both the plugin and the same standalone skills in one client; that produces duplicate entries.

Any skill can also run on its own, for example `/deslop` on a draft, `/tdd` for a regression test, or `/why` to trace a design decision.

### Skills

| Group | Skills |
| --- | --- |
| Entry point and setup | `ymode`, `setup-ymode`, `figure-it-out`, `automate-me` |
| Design and parallel work | `architect`, `arena`, `swarm`, `typescript-best-practices` |
| Review and verification | `interrogate`, `blast-radius`, `tdd`, `thermo-nuclear-code-quality-review`, `create-verification-skill`, `maintain-verification-skill` |
| Understanding and recall | `how`, `why`, `teach`, `bro`, `recall`, `reflect`, `show-me-your-work` |
| Pull requests and Git | `babysit`, `fix-ci`, `fix-merge-conflicts`, `get-pr-comments`, `make-pr-easy-to-review`, `what-did-i-get-done` |
| Code and prose cleanup | `code-cleanup`, `deslop`, `no-comments`, `technical-writing` |
| Principles | 21 `principle-*` skills, read by `ymode` when a rule affects the current decision |

[deslop](skills/deslop/SKILL.md) handles prose and [code-cleanup](skills/code-cleanup/SKILL.md) handles code.

## Plugin packaging

Cursor and Claude Code load this directory with their `--plugin-dir` option. Their manifests live in `.cursor-plugin/` and `.claude-plugin/`; `.claude-plugin/marketplace.json` also declares this directory as a single-plugin marketplace so `claude plugin marketplace add` accepts it. Native agent wrappers live in `agents/`; skills-only installs use the portable definitions inside the ymode skill.

Codex installs the skills through the links above. The Codex plugin validator rejects the `disable-model-invocation: true` field in the deslop skill, so a Codex plugin is built into a new directory named `ymode` outside this package:

```sh
bun tools/build-codex.ts --output /path/to/build/ymode
```

The build copies the package, moves the deslop files unchanged to `references/original/` inside the built skill, and adds a small entry point that reads them. It includes `.codex-plugin/plugin.json`, the branded image in `assets/`, this README, and the LICENSE. Building separately keeps the source untouched and lets the output be validated or installed on its own.

`install.sh` runs this build and the marketplace registration for Codex, and the marketplace registration for Claude Code. `build-codex.ts` on its own only builds; its `--version` option sets the version in the built manifest, which the installer uses to make Codex pick up each rebuild.

## Configure

Run [setup-ymode](skills/setup-ymode/SKILL.md) to record project preferences in `.ymode/preferences.md`: model choices, delegation limits, or Git conventions. No preference file is needed for the defaults.

## Layout

```
.claude-plugin/ .codex-plugin/ .cursor-plugin/   client manifests; .claude-plugin/ also holds the marketplace manifest
install.sh         interactive installer for Claude Code, Cursor, and Codex
agents/            native agent wrappers used by plugin installs
assets/            shared plugin branding
skills/            52 skills, one directory each
  ymode/           entry point: SKILL.md, playbooks/, references/, scripts/
  deslop/          prose skill; the Codex build wraps it unchanged
tests/             bun tests for the tools and the installer
tools/             installer, Codex build, validators (TypeScript)
```

## Maintain

Edit [skills/ymode/SKILL.md](skills/ymode/SKILL.md) for routing, the [execution policy](skills/ymode/references/execution-policy.md) for authorization, the [platform guide](skills/ymode/references/platforms.md) for host tool names, and the relevant [playbook](skills/ymode/playbooks/) for task steps.

Run the structural checks, tool tests, and typecheck from this directory:

```sh
bun tools/validate.ts
bun test
bun run typecheck
```

Run the TypeScript helper tests from `skills/ymode/scripts`:

```sh
bun test orch watch-pr
bun run typecheck
```

The optional coordination store keeps a Graphite-specific frontier command that default workflows do not call. The worktree audit is pstack's read-only script: it fetches `origin/main` for the merge column, reads `gh` PR state when available, scans this workspace's transcript directories for every host that has one, and never deletes anything. [VALIDATION.md](VALIDATION.md) records the checks performed on this package and their limits.

## Attribution and license

Ymode is an adaptation of [pstack](https://github.com/cursor/plugins/tree/93b00b8/pstack) by Lauren Tan, released under the [MIT license](https://github.com/cursor/plugins/blob/93b00b8/pstack/LICENSE). Its engineering workflows, principles, playbooks, agents, and helper scripts come from pstack v0.14.8, kept verbatim apart from the substitutions above. Ymode adds a local review handoff, a shared authorization policy, the platform guide, installation and packaging tools, and fixes to the PR watcher and the worktree audit's path handling.

Ymode is distributed under the root [MIT license](LICENSE). That file consolidates the copyright notices for the package and the MIT-licensed material it includes. Keep this README and the LICENSE with the package when redistributing it or substantial portions of its skills; the Codex build includes both.
