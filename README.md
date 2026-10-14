# Ymode

> [!WARNING]
> Ymode is my adaptation of pstack to my own workflow. The skills, defaults, and PR policy follow how I work. If you want the original, install the [pstack Cursor plugin](https://github.com/cursor/plugins/tree/main/pstack).

Ymode is a set of Agent Skills for Cursor, Claude Code, and Codex. It implements a requested change, reviews and verifies it, and hands the result back uncommitted. It commits or creates a PR only when you explicitly ask for that action.

The package has 61 skills: the `ymode` entry point, 36 supporting skills, and 24 engineering principles. The workflows adapt pstack v0.15.24 through host-neutral operations. The [platform guide](skills/ymode/references/platforms.md) maps those operations to each host, and the [execution policy](skills/ymode/references/execution-policy.md) keeps commits and PRs opt-in. The local `deslop` skill remains independent of upstream `unslop`.

## Requirements

- `install.sh` needs Bash 3.2 or newer. The Codex plugin build also needs Bun or Node.js 22.18 or newer.
- Skills that touch GitHub need an authenticated `gh` CLI.
- The package tools and tests need Bun. Run `bun install --frozen-lockfile` here first.

## Install

Keep this directory in a stable location; every install links back into it. From this directory run:

```sh
./install.sh
```

The script detects the harnesses on the machine, asks whether to install for your user or for one project, shows the plan, and asks for confirmation. Re-running it updates an existing install. `--dry-run` prints every command and link without changing anything.

For scripts and CI, pass the choices as flags:

```sh
./install.sh --harness claude cursor codex --yes
./install.sh --project /path/to/project --harness claude --yes
./install.sh --uninstall --harness cursor
```

| Harness | User-level install | Afterwards |
| --- | --- | --- |
| Claude Code | Registers this directory as a local marketplace and runs `claude plugin install ymode@ymode` | `/reload-plugins`, then `/ymode:ymode` |
| Cursor | Symlinks this directory to `~/.cursor/plugins/local/ymode` | **Developer: Reload Window**, then `/ymode` |
| Codex | Builds the Codex plugin into `~/.local/share/ymode/codex-marketplace` and runs `codex plugin add ymode@ymode` | New thread, then `$ymode` |

A project install links every skill into `.claude/skills`, `.cursor/skills`, and `.agents/skills` in that project. When the `claude` or `codex` CLI is missing, or the Codex build finds neither Bun nor Node.js, the script links the skills into that harness's user skills directory instead and says why. Do not install both the plugin and the standalone skills in one client; the installer removes leftover skill links before a plugin install, after confirmation.

## Use

Type `/ymode` in Cursor or Claude Code, or `$ymode` in Codex, then describe the task. A plugin install may show the entry as `ymode:ymode`. Any skill also runs on its own, for example `/deslop` on a draft or `/why` on a design decision.

| Group | Skills |
| --- | --- |
| Entry point and setup | `ymode`, `ymode-help`, `setup-ymode`, `figure-it-out`, `automate-me`, `sharpen`, `in-your-own-words` |
| Design and parallel work | `architect`, `arena`, `swarm`, `typescript-best-practices` |
| Review and verification | `interrogate`, `blast-radius`, `tdd`, `thermo-nuclear-code-quality-review`, `create-verification-skill`, `maintain-verification-skill`, `benchmark-checklist`, `correct` |
| Understanding and recall | `how`, `why`, `teach`, `bro`, `recall`, `ketchup`, `reflect`, `show-me-your-work` |
| Pull requests and Git | `babysit`, `fix-ci`, `fix-merge-conflicts`, `get-pr-comments`, `make-pr-easy-to-review`, `what-did-i-get-done` |
| Code and prose cleanup | `code-cleanup`, `deslop`, `no-comments`, `technical-writing` |
| Principles | 24 `principle-*` skills, including `principle-explain-the-number`, read when a rule affects the current decision |

Run `setup-ymode` to record model choices, delegation limits, or Git conventions in `.ymode/preferences.md`. The defaults need no file.

## Maintain

Edit [skills/ymode/SKILL.md](skills/ymode/SKILL.md) for routing, the [execution policy](skills/ymode/references/execution-policy.md) for authorization, the [platform guide](skills/ymode/references/platforms.md) for host tool names, and the relevant [playbook](skills/ymode/playbooks/) for task steps.

Claude Code refreshes a cached plugin only when `version` in `.claude-plugin/plugin.json` changes. After editing skills, bump the version in the three client manifests and re-run the installer, or test live with `claude --plugin-dir /path/to/ymode`.

Check the package from this directory:

```sh
bun tools/validate.ts
bun test
bun run typecheck
```

The helper scripts have a separate suite and typecheck:

```sh
cd skills/ymode/scripts
bun install --frozen-lockfile
bun run test
bun run typecheck
```

For an upstream refresh, use Python 3.9 or newer and Git to prepare mapped base, current, incoming, and merged snapshots outside both repositories:

```sh
python3 tools/port-pstack.py --upstream /path/to/cursor-plugins --local . --output /tmp/ymode-port --base <previous-upstream-sha> --target <new-upstream-sha>
```

The tool requires explicit upstream revisions, excludes `unslop`, and writes only the output directory. It inventories additions and conflicts without applying them. `--local-ref` selects the local commit and defaults to `HEAD`. Repeating the same inputs is safe; different inputs require a new output directory. Resolve conflicts and review clean merges before copying selected files into this package. Preserve local authorization, deslop, platform adapters, regression fixes, and local-only files. The next refresh starts from upstream `1e5c90a4b6f249917bd21fe361b3a2a7deb741b8`; replaying this port uses upstream base `12d587dfb20741cafc376c42c696c5f6e2a64487` and local base `a3022323c833376f2a2618ce85dba430fcdc2b66`.

[VALIDATION.md](VALIDATION.md) records the checks performed on this package and their limits.

## Attribution and license

Ymode adapts [pstack v0.15.24](https://github.com/cursor/plugins/tree/1e5c90a4b6f249917bd21fe361b3a2a7deb741b8/pstack) by Lauren Tan, released under the [MIT license](https://github.com/cursor/plugins/blob/1e5c90a4b6f249917bd21fe361b3a2a7deb741b8/pstack/LICENSE). Its workflows, principles, playbooks, agents, and helper scripts retain ymode's host adapters and local fixes. Ymode adds deslop, the local review handoff, the execution policy, the platform guide, and the installation and packaging tools. Upstream metadata for explicit invocation is adapted to this package's supported frontmatter; command descriptions and workflow routing retain that intent, while host discovery controls can differ.

The root [LICENSE](LICENSE) is MIT and consolidates the copyright notices for the package and the MIT-licensed material it includes. Keep this README and the LICENSE with the package when redistributing it or substantial portions of its skills.
