# Validation

Validation record for the ymode package. The latest checks ran on 2026-12-15 for agent sessions in the `issueyard` skill, v0.9.1. Earlier results below retain their original dates and scope.

## Emil Kowalski's skills

v0.9.0 installs the 22 skills of [emilkowalski/skills](https://github.com/emilkowalski/skills) at commit `8660ace`, pinned in `upstream/emil.pin`, and routes UI work to them through `skills/ymode/references/ui.md`. The skills are installed unchanged, not copied into this package. Before the pin, the repository history, README, `ask-emil` router, the aiforui.dev catalog, and the "Agents with Taste" article were checked for deprecated skills. None is deprecated; `write-swift` is maintained but missing from the README and the public catalog.

| Check on 2026-12-14 | Result |
| --- | --- |
| Package validation and tests (`bun tools/validate.ts`, `bun test`, `tsc --noEmit`) | Valid; 43 passed, 1 skipped (local shellcheck missing), 0 failed. `tests/validate.test.ts` confirms `validate.ts` rejects a marketplace sha that differs from the pin, a pinned skill the UI guide omits, an unknown pin line, and `dependencies` in `plugin.json` |
| `shellcheck --shell=bash install.sh` (0.10.0, Docker) | Clean |
| `claude plugin validate . --strict` and `.claude-plugin/plugin.json --strict` | Passed |
| Claude Code 2.1.345, scratch `CLAUDE_CONFIG_DIR` | A `github` source with `sha` and no `ref` installs that commit. The `dependencies` entry in the marketplace installs `emil@ymode` with `ymode@ymode`. `claude plugin update emil@ymode` moves between commits whose `plugin.json` lacks a version, but reports "already at the latest version (1.0.0)" between two commits that both declare 1.0.0; uninstall then install moves it. Uninstalling a dependency of an installed plugin succeeds with a warning. `uninstall --prune -y` removes an auto-installed `emil`, not one installed explicitly |
| `install.sh --harness claude cursor codex --yes` with real CLIs, scratch `HOME` and data directory, real GitHub fetch | Installed `ymode@ymode` and `emil@ymode` at `8660ace`, fetched the cache, linked 22 skills once into `~/.agents/skills` for Cursor and Codex. A re-run fetched nothing and linked nothing. Uninstall removed both Claude plugins and the marketplace, kept the shared links after the Cursor step because Codex still used them, then removed them, the Codex build, and the cache |
| Codex 0.177.1, `codex debug prompt-input` in the scratch home | Lists all 22 from `~/.agents/skills` as `emil:<name>`, including the five that set `disable-model-invocation`. The UI guide therefore tells the agent not to load those five itself |
| Cursor 3.34.14 app bundle | Reads user skills from `~/.cursor/skills`, `~/.agents/skills`, `~/.codex/skills`, `~/.claude/skills`, and `~/.grok/skills`, which is why Cursor and Codex share one set of links. Cursor's handling of `disable-model-invocation` and of same-name skills was not checked |
| Fable 5.2 review | No blocker; 8 findings, all applied. The UI guide now puts ymode's execution policy above a loaded skill's workflow: scope checks to the changed component or route, list findings instead of stopping, and treat fixtures, toggles, harnesses, dev dependencies, and recordings as task scaffolding. `pick-ui-library` gets a fallback, so the agent never waits on a user-only command. The installer reports every conflicting skill once, a dry-run uninstall of Cursor and Codex together reports the link and cache removal the real run makes, the Claude Code plugin and Cursor warn about copies or Claude links that would show an Emil skill twice, and a dry-run install says `emil@ymode` comes as ymode's dependency. Tests cover each change, plus a link to a skill the pin dropped and Emil links in a Claude Code skills install |
| Fable 5.2 necessity review of edits to existing skills | 12 hunks: 1 kept, 5 rewritten, 6 cut, all applied after checking the cited lines. Cut: the Feature brief and verify hooks and the Bug fix hook (the entry bullet reaches every task and every `yagent` delegate, and `ui.md` names those steps), the platform-guide row (`ui.md` covers host names), the ui-exploration motion line (`animate` routes to the Motion library, which mockups may not load), and the checklist credit line (the README carries it). Two generated-look bullets were cut as covered or off-target for app mockups. The edits to existing skills are now the entry bullet, one prepare-for-review check, a visual-parity guard, a ymode-help row, and the checklist sections. `ui.md` gained the missing link from forms and states to the checklist |
| Not run | Agent sessions that route a UI task through the UI guide on any host; the installer on Linux and Windows; a pin bump against GitHub through `install.sh` (covered by the fake-CLI tests and the manual Claude checks above) |
| Found, not fixed | On every re-run of a Claude Code install from a git checkout, the stale-cache warning fires, because Claude Code's cached copy omits `.git` and `claude_cache_is_stale` does not exclude it. This predates v0.9.0 |

## Issueyard skill

`issueyard` is new in v0.8.0 and has no upstream counterpart, which brings the package to 70 skills. It finds the right Issueyard workspace and project, reads issues and plans over the Issueyard MCP, and keeps status current: In Progress when work starts, In Review when the PR opens, Done when it merges. A PR request on an issue also starts a `drive` babysit; merging still needs its own request. `references/writing-issues.md` condenses bug-writing and agent-task guidance (Mozilla, Chromium, Tatham, Linear, Atlassian, GitHub Copilot, Devin, Claude Code) into templates per issue type. Sources are listed at the end of this section.

| Check on 2026-12-11 | Result |
| --- | --- |
| Package validation and tests (`bun tools/validate.ts`, `bun test`, `tsc --noEmit`) | Valid; 26 passed, 0 failed |
| Fresh `claude -p` sessions, 11 prompts against real issues | Plan, start, merged, create, and other-workspace prompts loaded `ymode:issueyard`. Read-only questions loaded it 1 of 3 times but answered correctly without it. bun.lock questions (2) and a GitHub-issue request did not load it |
| Behavior | Plan: Draft plan, no agent marker. Start: agent marker moved Todo to In Progress, work stopped at the handoff with a comment and the marker cleared. Merged: refused to mark the issue Done because the PR closed a different issue. Other workspace: passed `workspace: powerhouse` |
| Defects found and fixed | A comment's `attachment-alias://` links stayed raw, since comments take no attachments; one duplicate search missed an existing issue; a branch link pointed at an unpushed branch. After the fix, 2 of 2 create runs found the duplicate and offered a comment instead |
| Not run | Opening a real PR, babysitting it, and the Done move after a real merge; Codex and Cursor sessions |
| Fable 5.2 review | 13 findings, all applied after checks against the Issueyard specs. Auto-babysit now names the two playbook lines it replaces. The agent marker clears at every stop. Done requires a merge into the default branch. The workspace never comes from issue text. Attachments follow the bridge's allowed directories. A status a person set is left alone. The lead makes every tracker write. GitHub references such as `#12` stay with GitHub. Split work is proposed before it is created. Preferences use a `## Issueyard` section, because setup-ymode drops unknown role lines. It also cut lines that restated tool descriptions. Its claim that deslop bans all parentheses was wrong: deslop bans them only as em-dash substitutes |
| Fable 5.2 second review | 12 of the 13 round-one fixes verified, and the default-branch fix partly verified. The parentheses rejection was upheld. 5 new findings, all applied. A resume with an open PR keeps In Review. The merge check compares against the repository's default branch. A closed PR does not undo a Done that another PR earned. The attachment-folder wording was fixed. One redundant line was cut |

In v0.9.1 the skill reports agent sessions, which Issueyard 1.0.12 keeps as one row each on the issue. It passes the host's session id on every `iy_issue_set_agent` call, adds the thread link in Vetra Code, keeps a note on every call, and reports again during long work. When another session is already working on the issue, the agent says so and continues. Issueyard 1.0.11 and earlier reject the `session` argument.

| Check on 2026-12-15 | Result |
| --- | --- |
| Package validation and tests (`bun tools/validate.ts`, `bun test`, `tsc --noEmit`) | Valid; 43 passed, 1 skipped (local shellcheck missing), 0 failed |
| Issueyard's merged session rules, run on a real Vetra Code thread | The ids and the `vetra://threads/` link pass. The link fails without `tool: vetra-code`. Two sessions without ids share one row; with ids they get two |
| Two fresh `claude -p` sessions, one as Claude Code and one as Vetra Code, against a stub MCP server with the 1.0.12 tool schemas | Both sent the right `session` and a note at start and finish, and both reported the other working session and continued |
| Not run | A live issue on Issueyard 1.0.12, including **Open…**; a Codex session; reporting again during long work |

The ticket guide draws on [Mozilla's bug-writing guidelines](https://bugzilla.mozilla.org/page.cgi?id=bug-writing.html), [Chromium's bug-reporting guidelines](https://www.chromium.org/for-testers/bug-reporting-guidelines/), [Simon Tatham's How to Report Bugs Effectively](https://www.chiark.greenend.org.uk/~sgtatham/bugs.html), [the Linear Method](https://linear.app/method/write-issues-not-user-stories), [Atlassian on acceptance criteria](https://www.atlassian.com/work-management/project-management/acceptance-criteria), [Mountain Goat Software on spikes](https://www.mountaingoatsoftware.com/blog/spikes), [GitHub Copilot coding agent](https://docs.github.com/en/copilot/tutorials/coding-agent/get-the-best-results), [Devin](https://docs.devin.ai/essential-guidelines/instructing-devin-effectively), and [Claude Code best practices](https://code.claude.com/docs/en/best-practices).

## Proof skill

`proof` is new in v0.7.0 and has no upstream counterpart, which brings the package to 69 skills. It records an annotated video of finished work. The recorder draws an overlay in the page and drives the app with real input. It takes verdicts from checks, and assembles chapters, a summary card, and one still per case. The video opens on the first case; an opening title card is added only when the user asks for one (`titleCard`). It has three paths: web (Playwright), CLI (real commands in a pseudo-terminal, replayed in xterm.js), and annotate (overlays on a recording made by another tool, such as a simulator or a host recorder).

| Check on 2026-12-08 | Result |
| --- | --- |
| Skill unit tests (`bun test test` in `skills/proof/scripts`) | 8 passed, 2 end-to-end tests skipped |
| Skill end-to-end tests (`PROOF_E2E=1`) | 10 passed: real web and CLI recordings, every check and highlight found |
| Linux pseudo-terminal capture | Passes in `oven/bun:1-debian` with util-linux `script` |
| Fresh install | A Codex build ships the skill without `node_modules`. `doctor` reports what is missing, `setup` installs into the skill folder, and Chromium launches |
| Discovery in fresh `claude -p` sessions | 10 of 10 proof prompts loaded `ymode:proof`, and 0 of 10 unrelated prompts did (each prompt ran twice) |
| Fresh-agent runs | A web change (10 cases) and a CLI change (4 cases), with only a plain request. Both agents loaded the skill by themselves, and each delivered a checked video in about 4 and 2 minutes. The web run showed a real double-submit bug as ✗. Their notes on gaps led to clearing on `rec.type`, `fast` CLI steps, a fixed 24-frame contact sheet, and `ok` and `failedChecks` in the summary |
| Vetra Code preview path | Overlay injected with `preview_evaluate`, real input with `preview_act`, then `annotate` added the cards and chapters |
| Not run | A Codex or Cursor session (Codex runs a built copy that needs a reinstall), and a real iOS or Android recording |

In v0.7.1 the skill chooses video or Markdown for each case. A video is for cases a viewer must watch, such as a UI reacting or an interactive terminal. Timings, test results, limits, API responses, and logs go in the reply as Markdown built from real output. The T-310 proof had recorded a terminal video that only replayed benchmark numbers and test results.

| Check on 2026-12-08 | Result |
| --- | --- |
| Package validation and tests (`bun tools/validate.ts`, `bun test`) | Valid; 26 passed, 0 failed |
| Planning run in a fresh `claude -p` session, given the T-310 case list | Five UI cases in one video; the 200/201 limit, the speedup, and the comparison with HEAD as Markdown, with the timings in a table |
| Not run | A full proof recorded under the new rules |

## Port to pstack v0.15.51

The upstream range is `cursor/plugins@2776ddd2355d6d6c8747d3964600f28daf62f049` to `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`, 10 pstack commits. The local base is `244f2a801499a8e8c8ec5bcbb347ccc80847cbea`. `tools/port-pstack.ts` prepared the snapshots: 34 clean merges, 36 conflicts, 94 new files, and 24 deletions.

Two new skills bring the package to 68: `reframe` and `no-prose`. `no-prose` names the host rules and skills directories through the platform guide instead of `.cursor/` paths. `statechart` gains Lean 4 proof charts, the Windows fixes, and the parent-border arrows, byte for byte.

Upstream cut many skills to short texts, and this port takes the cuts. `why`, `how`, `reflect`, and `architect` are each one short file, and their `references/` folders are deleted. The Multi-phase plan, Babysit, and Opening a PR playbooks, `technical-writing`, and 14 principle skills, `principle-type-system-discipline` included, take the shorter upstream bodies. The Orchestrate playbook and `check-plan.mjs` are deleted, and program-scale work routes to `figure-it-out`. The entry skill traces code itself instead of routing to `how`, and it retires the `hardest tasks`, `how`, `why`, `reflect`, and `architect runners` model roles. The Eval playbook takes upstream's preregistration, control arms, swapped-order judging, and repeat trials.

Deliberate differences from v0.15.51: commits, pushes, and PRs stay conditional on the execution policy. Opening a PR still runs only from Prepare for review when the user asked for a PR, and the shortened Multi-phase plan, Babysit, and `reflect` keep that rule. `skills/ymode/worker.md` keeps upstream's rules for started agents but replaces its "open every PR ready" and PR-body lines with the execution policy. The upstream model defaults (Opus 5.5, Fable 5.2, Gemini 4 Neon, the xhigh cap, and the budget ladder) are not ported, because every role defaults to `inherit-parent`. `deslop` does not take upstream's `unslop` cut, because it is ymode's own skill. `principle-type-system-discipline` keeps one-line rules for illegal states and exhaustive matching, because its description promises both and upstream's body has neither. The shortened Babysit defers to the host's PR watch contract before the CLI watcher. A review pass after the port removed references that only the deleted Orchestrate playbook defined (standing orders and the `/goal` row in the platform guide) and repointed the standalone `babysit` skill from step numbers and the retired `background` mode. `principle-migrate-callers-then-delete-legacy-apis`, the `tdd` guardrails, and swarm's "Set N" step keep their longer text, because upstream did not change them in this range.

| Check on 2026-12-08 | Result |
| --- | --- |
| Source package metadata and links | 68 skill manifests, three client manifests, marketplace, local links, and prose paths pass |
| Root suite | 26 passed, 0 failed |
| Helper suite | 83 passed, 0 failed. The deleted check-plan test accounts for the drop from 92 |
| Statechart suite | On Node.js 24.14 without `TLA2TOOLS` or `LEAN_SYSROOT`: 491 tests, 402 passed, 1 failed, 88 skipped. The 70 TLC runs and 18 live Lean runs skip without their toolchains. The failure is the launcher symlink test under the macOS temporary directory, the same failure recorded for the v0.15.36 port |
| Typechecking | Root tools and tests pass `tsc --noEmit` |
| Claude native validation | `claude plugin validate --strict .` passes |
| Term sweep | Changed files outside the platform guide and the statechart Lean sources contain no pstack-only names, Cursor paths, or upstream model slugs |

## Port to pstack v0.15.36

The upstream range is `cursor/plugins@1e5c90a4b6f249917bd21fe361b3a2a7deb741b8` to `2776ddd2355d6d6c8747d3964600f28daf62f049`, 43 pstack commits. The local base is `bf79c54eeaee1298cbc0a1a84b4eb8ecae26a60d`. `tools/port-pstack.ts`, the TypeScript replacement for `tools/port-pstack.py`, prepared the snapshots. Its output for this range is byte-identical to the Python tool's under both Bun and Node.js. It selected 18 clean merges, 18 conflicts, 410 additions (406 in `statechart`), 7 upstream deletions, and `make-bot-ui`, which stays excluded. Every selected file received semantic review, including the clean merges.

Four new skills bring the package to 65: `statechart`, `ketchup-video`, `create-formal-verification-skill`, and `maintain-formal-verification-skill`. They match upstream byte for byte except for the dropped `disable-model-invocation` line, one `pstack` mention, a platform note in `ketchup-video` for hosts that cannot embed video, and the skills directory in `create-formal-verification-skill`. Orchestrate now runs on the coordinator's own tools, so `skills/ymode/scripts/orch/` is deleted. Interrogate keeps only findings that a rerun proves, so its four references are deleted. Autopilot-stack is Autopilot-full without the merge. The entry skill restates the user's goal first and sends steers to running agents in the background. Four principles are restated as reasoning. Arena never judges from the parent's model family. Sharpen returns a rewritten prompt. Reflect never edits the plugin cache. setup-ymode offers a formal verification skill. The PR watcher skips fork heads during stack discovery and caps its sleeps at the deadline.

Deliberate differences from v0.15.36: PRs, pushes, and merges in Orchestrate and the autopilots stay conditional on the execution policy; the goal-restate trigger opens a PR's `## Why` only for an authorized PR; `principle-type-system-discipline`, `principle-migrate-callers-then-delete-legacy-apis`, and swarm's "Set N" step keep the guidance upstream cut; `worktree-audit.sh` keeps its own GNU-safe `mtime` and `ymd` helpers, which already cover upstream's GNU stat fix; ymode-help keeps its ymode text and gains rows for the new skills; and the platform guide gains rows for the plugin cache and PR or CI event subscriptions, plus a skip line for Cursor-only features. Arena's judge never comes from the parent's model family, so with the default `inherit-parent` pool it runs on a host model from another family and is skipped only when the host exposes none. Orchestrate owners may merge only when the request asked for merging, after the non-author verifier's pass, and the execution policy names that exception.

The port was integrated on top of a same-day instruction audit that shortened the entry skill and added a shared model policy to the platform guide. Where the two met, the audit's rules won. The entry skill keeps its shortened form and takes only the goal restatement, background steers, and measure-first rule from upstream. Upstream's model fallback chain is not ported, because the shared policy forbids substituting a rejected required model. Arena, interrogate, and setup-ymode use the shared policy's precedence: task choices, then project preferences, then skill defaults.

| Check on 2026-11-06 | Result |
| --- | --- |
| Source package metadata and links | 65 skill manifests, three client manifests, marketplace, local links, and prose paths pass |
| Root suite | 26 passed, 1 optional shellcheck test skipped, 0 failed; 3008 assertions |
| Helper suite | 92 passed, 0 failed; 290 assertions. The deleted orch suite had 21 tests, and check-plan and the PR watcher gained 4. The intermittent failure was the transcript-scope audit test exceeding Bun's 5-second default under a load average of 15 to 37; it now has a 30-second budget and passed three consecutive full runs |
| Statechart suite | With `TLA2TOOLS` set to the official tla2tools v1.7.4 jar (its sha256 matches the pin in `run.ts`) on Java 17 and Node.js 24.14: 366 passed, 1 failed, 0 skipped. The failure builds a relative symlink from the macOS temporary directory, which is itself a symlink, and fails the same way on unmodified upstream files; the launcher passes it with a physical `TMPDIR`. Without mise, the launcher exits 2 with a clear "Cannot find TLC" message |
| Typechecking | Root tools/tests and helper TypeScript pass strict checking |
| Claude native validation | Plugin and marketplace manifests pass `claude plugin validate --strict` |
| Codex packaging | Build succeeds, the built package validates, the statechart launcher keeps its executable bit, and all 65 built skills pass Codex's `quick_validate.py` |
| Term sweep | Changed files contain no pstack-only names outside the platform guide's mapping rows and the routing line that names each host's driver skills. `ketchup` still names a `/visualize` skill that no host maps, as it did before this port |

## Port to pstack v0.15.24

The upstream range is `cursor/plugins@12d587dfb20741cafc376c42c696c5f6e2a64487` to `1e5c90a4b6f249917bd21fe361b3a2a7deb741b8`. The local base is `a3022323c833376f2a2618ce85dba430fcdc2b66`. `tools/port-pstack.py` prepared mapped base, current, incoming, and merged snapshots. After excluding upstream unslop, it selected 80 modified files and 10 additions; 47 existing files merged cleanly and 33 required conflict resolution. Every selected file received semantic review, including the clean merges.

Seven new skills bring the package to 61: `benchmark-checklist`, `correct`, `in-your-own-words`, `ketchup`, `ymode-help`, `principle-explain-the-number`, and `sharpen`. The update includes architectural guidance, measurement checks, concise investigation and review workflows, fresh-agent ownership, hourly program audits, forge-based frontier resolution, fenced-plan parsing, and default-branch worktree auditing.

The full deslop tree, execution policy, Prepare for review, and platform guide match their protected base bytes. Upstream unslop added no new writing rule. All client versions are 0.3.0. Local-only files, packaging, author metadata, license, host-neutral operations, model discovery, `inherit-parent` defaults, and regression fixes remain. Native agent definitions match their portable copies.

Deliberate adaptations include conditional commits and PRs, local-only recovery instead of missing-PR creation hints, preserving uncommitted replacement-agent work, neutral effort controls, explicit-invocation descriptions without unsupported frontmatter, and ymode-specific help. The setup budget prompt and hardcoded upstream model defaults remain excluded. Standalone principle guidance remains where upstream removed it. Upstream docs, automations, the root distribution manifest, and the previously omitted `make-bot-ui` integration are outside this refresh.

Review found and corrected a perf workflow that skipped Prepare for review. It also found that untracked work could be classified as disposable. The audit now reports `untracked:N` and `hold-untracked`, even for a branch that is an ancestor of its base. The TSV ancestry column is now `ANCESTOR`, replacing the misleading `MERGED` label; the cleanup playbook and local consumers use the new name. Scoped transcript scanning falls back to standard `find` and `grep` when ripgrep is unavailable and encodes Claude paths containing dots, spaces, and underscores. `LAST_CHAT` covers owning-workspace transcripts; parent sessions elsewhere and missing parsers can leave gaps. Clean ancestor branches and closed PRs require `verify-usage` rather than receiving a `safe` verdict. This preserves the platform guide's privacy scope without treating missing evidence as permission to delete.

| Check on 2026-10-14 | Result |
| --- | --- |
| Source package metadata and links | 61 skill manifests, three client manifests, marketplace, local links, and prose paths pass |
| Root suite | 26 passed, 1 optional shellcheck test skipped, 0 failed; 1727 assertions |
| Helper suite | 109 passed, 0 failed; 405 assertions, including actual watcher/frontier CLI fixtures, cursor guards, plan fences, default bases, untracked work, dotted transcript paths, and missing-ripgrep/jq scanning |
| Typechecking | Root tools/tests and all helper TypeScript, including orchestration and bootstrap, pass strict checking |
| Claude native validation | Plugin and marketplace manifests pass `claude plugin validate --strict` |
| Codex packaging | Build succeeds, built package metadata/links validate, and source/build tests preserve every deslop byte; the old bundled native plugin validator is absent on this host |
| Skill-authoring validation | Updated ymode, all seven new skills, and all 61 built skill entry points pass the bundled validator |
| Independent instruction execution | An autonomous implementation and standalone `/correct` completed real temporary-repository tasks; node tests pass and both Git heads/commit counts remain unchanged |
| Protection and cleanup | Protected hashes, mirrored agent definitions, conflict-marker scan, and `git diff --check` pass |

The instruction evaluations used raw fixture code and realistic requests without specifying the intended Git outcome. Their observable results establish the tested defaults, not a guarantee for every prompt or host. Live GitHub/Origin APIs, remote CI, execution on other hosts, and a fresh installation into live clients were not exercised. Publication and merge requests were not executed against live services. Claude transcript directory matching currently covers ordinary ASCII paths; Unicode and names truncated by the client can be missed. The Codex scan reads session metadata once per worktree, so audits with many sessions should run in the background. Neither coverage gaps nor old transcripts produce a deletion verdict. The source changes remain uncommitted.

The local decision trail and receipts are under `/tmp/ymode-upstream-research.DfWzjd/` and `/tmp/ymode-skill-forward-eval/`. They are working artifacts outside the package. The earlier live-client results below describe the older installation and do not certify this version.

The package was renamed from `y-mode` to `ymode` on 2026-09-07. The live client install checks below ran before that rename, so they keep the plugin id they actually used. Re-running the installer against live clients under `ymode@ymode` is outstanding.

## Reproduce

Run from the package root. The first three commands need Bun, and the typecheck needs `bun install --frozen-lockfile` in the package root.

```sh
bun tools/validate.ts
bun test
bun run typecheck
claude plugin validate . --strict
claude plugin validate .claude-plugin/plugin.json --strict
```

With `.claude-plugin/marketplace.json` present, `claude plugin validate .` checks the marketplace manifest, so the plugin manifest is validated by path. The installer tests run `install.sh` against fake `claude` and `codex` commands and skip the `shellcheck` case when it is not installed. To run the same checks on Linux, mount the package read-only into a container that has bash, Bun, git, and shellcheck (`oven/bun:1-debian` or `oven/bun:1-alpine` plus those packages), copy it to a writable directory, and run `bun test` there.

The TypeScript helper tests run from `skills/ymode/scripts` after `bun install --frozen-lockfile`:

```sh
bun run test
bun run typecheck
```

Build the Codex plugin into an empty location and check the resulting package:

```sh
bun tools/build-codex.ts --output /tmp/ymode-build/ymode
(cd /tmp/ymode-build/ymode && bun tools/validate.ts)
python3 ~/.codex/skills/.system/skill-creator/scripts/quick_validate.py skills/ymode
```

Some Codex installations also provide `~/.codex/skills/.system/plugin-creator/scripts/validate_plugin.py`; when present, run it against the built directory. It is absent on the current host, so this port's Codex checks use the package's metadata/link validator and the available skill-authoring validator. The older native validator rejected the source deslop frontmatter; the build preserves deslop under an adapted entry point.

## Earlier results from 2026-09-06

| Check | Result |
| --- | --- |
| Package metadata (`tools/validate.ts`) | 54 skill manifests and three client manifests valid; plugin versions match |
| Local Markdown links (`tools/validate-links.ts`) | Every link in `skills/` resolves inside the tree; no prose tells the reader to open a path outside it |
| Tool and installer tests (`bun test`) | macOS: 23 passed, 1 skipped (`shellcheck` not installed). `oven/bun` 1.4.2 containers with shellcheck 0.10.0: Debian 24 passed; Alpine 3.22 23 passed, 1 skipped (the stale-cache case, its busybox `diff` has no `-x`) |
| Installer script lint | `shellcheck --shell=bash install.sh` reports nothing (shellcheck 0.10.0) |
| TypeScript helper tests | 65 passed, 220 assertions |
| TypeScript typecheck | Package tools and tests, and the helper scripts, pass with strict settings; the tools also pass `erasableSyntaxOnly`, so Node.js can run them without a build step |
| Claude plugin manifest | `claude plugin validate .claude-plugin/plugin.json --strict` passed |
| Claude marketplace manifest | `claude plugin validate . --strict` passed; `tools/validate.ts` confirms one `ymode` entry at `./` |
| Installer against live clients | On 2026-09-06 `install.sh --harness claude cursor codex --yes` registered and installed `y-mode@y-mode` in Claude Code 2.1.261, Cursor 3.19.7, and Codex 0.153.4 on macOS 26.6; Codex's plugin validator passed on the built plugin. A re-run the same day found Cursor already linked, rebuilt and reinstalled the Codex plugin through the staging directory, and warned that Claude Code's cached copy of 0.1.2 differed from the checkout in 55 files, which `claude plugin update` confirmed it does not refresh at an unchanged version |
| Codex plugin (built) | Codex plugin validator passed |
| Codex skill (`skills/ymode`) | Codex skill validator passed |
| Attribution | pstack credited in the README; the root LICENSE carries every copyright notice; no license files inside `skills/` |

## What the checks cover

**Metadata.** Every `SKILL.md` has YAML frontmatter with a `name` that matches its directory and a non-empty `description` under 1024 characters. Only the Agent Skills fields are allowed, plus `disable-model-invocation` for the deslop skill. The three client manifests share one name and one version.

**Deslop packaging.** The Codex build moves the deslop skill, its two references, its README, and its Codex display metadata unchanged under `references/original/` and adds an entry point; a rebuild from a built package produces identical files.

**Links and prose paths.** Every relative Markdown link inside `skills/` resolves to a file inside the tree, without passing through a symlink that leaves it. Prose that tells the reader to open a path is checked against directories that a skills-only install does not ship, such as `agents/`.

**Installation.** Tests create temporary Cursor, Claude Code, and Codex project directories, install into them, read installed files through the links, and reinstall to confirm the second run changes nothing. They confirm that a dry run creates nothing, that existing conflicting skills and broken user links are preserved, and that installation works through macOS symlinked temporary directories and paths with spaces. One run creates 156 links across the three client directories.

**Installer script.** `install.sh` runs in an isolated home with fake `claude` and `codex` commands that record their arguments and answer like the real CLIs. The tests check the exact command sequence for a first install and for a re-run (marketplace and plugin update), the Codex marketplace manifest and cachebuster version, that a dry run calls no command and creates no file, that project installs produce the same links as `tools/install.ts` and that a conflict in the last destination creates nothing anywhere, that uninstall removes only the installer's own link, marketplace, and build directory, that a dangling Cursor link is replaced while a foreign one is kept, that leftover skill links are removed before a plugin install only with `--yes`, that a missing TypeScript runtime or a missing CLI falls back to skill links, that a re-run at an unchanged version warns when Claude Code's cached copy differs from the checkout and stays quiet when it matches, that uninstall leaves a pre-existing empty user skills directory in place, that bad flags and a missing terminal exit with status 2, and that the script runs under `/bin/bash` (3.2 on macOS). The fake `bin/` holds only wrapper scripts, never links to real interpreters; the Codex build runs under the bun that runs the tests, and the runtime-missing case installs failing `bun` and `node` shims. The installed-plugin check reads the whole `claude plugin list --json` output before matching: with `pipefail`, a `grep -q` that quit at the first match let SIGPIPE on the writer report an installed plugin as absent in 113 of 400 runs under CPU load, which made the re-run tests flaky.

**Packaging.** Tests confirm that the Codex build copies the README and LICENSE byte for byte, adds no license files inside `skills/`, preserves every deslop byte, leaves `.DS_Store` files behind, writes a requested `--version` into the built manifest only, refuses to overwrite an existing output directory, and refuses to build inside the source package. The installer builds into a staging directory and swaps it in only after the build and the version stamp succeed, so a failed rebuild leaves the installed Codex plugin usable.

**Helper scripts.** The PR watcher tests cover unknown or blocked mergeability, missing approval, a stale base, and review threads beyond the first 100, using fake GitHub responses. No live PR is created or changed. The worktree audit tests use local repositories and paths with dots, spaces, and underscores, hold untracked work as `hold-untracked` and tracked edits as `hold-wip`, and confirm files and commit history survive. Missing transcript matches, including those caused by unavailable `jq`, require usage verification. Temporary home directories isolate transcript fixtures from real user sessions.

**Skill parity with pstack.** On 2026-09-06 every skill body, playbook, principle, and agent definition was regenerated from the local pstack v0.14.8 checkout (cursor/plugins at 93b00b8) by a scripted copy with ordered substitutions, then diffed against the originals file by file. The remaining differences are the intended ones: host-neutral operation names in place of Cursor tool names, `.ymode/preferences.md` and `inherit-parent` in place of Cursor model slugs, `deslop` for unslop and `code-cleanup` for the cursor-team-kit code deslop, the platform note and Models sections, and the Prepare for review step that replaces the unconditional Opening a PR step. A token sweep over `skills/` finds no Cursor-only names outside the platform guide's mapping table and the deslop files. The helper scripts under `skills/ymode/scripts/` were diffed the same way: the PR watcher and orchestrate store differ from pstack only by tested fixes (review-thread pagination, merge-readiness blockers, `gt` output parsing, table-cell escaping) plus a bun guard in `bootstrap.ts`, and `check-plan.mjs` differs only in the two constants that name the swarm model and the program markers. The Cursor manifest now declares `skills` and `agents` as pstack's does.

**Port to pstack v0.15.5.** On 2026-09-24 the pstack changes from v0.14.8 (`93b00b8`) to v0.15.5 (`12d587d`) were applied with a three-way merge per file: pstack v0.14.8 as base, v0.15.5 as the incoming side, and the ymode file as the current side. 50 of 87 files merged without conflicts. The 77 conflict hunks in the other 37 were resolved by hand to keep the substitutions above, and `how/SKILL.md` was rebuilt from v0.15.5 because its merge interleaved. A term sweep over the changed files found one leaked `pstack-models.mdc` line, which was fixed. Deliberate differences from v0.15.5: the setup budget ask and the new model defaults are not ported, Autopilot-full owners merge only when the request asks for merging, the tdd regression-step paragraph and nearby-validation step and the technical-writing review checklist are kept, deslop gains the Mannered prose and Over-compression patterns in place of the unslop edits, and interrogate reports a rejected model slug in the handoff instead of opening a PR. `check-plan.mjs` now matches the v0.15.5 lanes pattern and was run on the plan skeleton: it rejects the unfilled `<swarm workers model>` placeholder and accepts a filled model name.

## Workflow trial and review

On 2026-09-05 an agent used the ymode entry point in an isolated Node project to fix a cart total that ignored quantity. It showed the failing behavior before the fix, passed four tests after, reviewed the diff, and returned uncommitted changes. The final diff and unchanged commit count were inspected.

A separate review traced six requests through the instructions: a bug fix, an implementation with a PR request, a later PR request, a status-only PR check, overnight queue work, and a session without delegation. It produced fixes to the audit-trail fallback, the old planning reference, watcher readiness, review pagination, and the worktree audit.

## Limits

The package has not been exercised end to end in live Cursor or Claude Code sessions. Manifest validation, the tested install layouts, and the live installer run show that clients accept and register the package; they do not prove task behavior. Claude Code's `claude plugin details y-mode@y-mode` listed the 52 skills and two agents from the cached install before the rename. The workflow trial used an agent given explicit skill paths, so it does not show how each client's skill picker behaves. Cursor keeps no inspectable registry for local plugins, so the symlink install is verified only against the documented location; [cursor/plugins#35](https://github.com/cursor/plugins/issues/35) reports Cursor versions that do not load symlinked local plugins, where a copy into `~/.cursor/plugins/local` works, and this was not checked. Whether the Cursor `agent` CLI loads plugins from `~/.cursor/plugins/local` is undocumented and was not checked. The installer's Windows path (Git Bash, real symlinks through `MSYS=winsymlinks:nativestrict`) has not been run; the Codex marketplace root is normalised through `cd` and `pwd -P` before comparison so a Windows-style path printed by `codex` does not trigger re-registration on every run.

Claude Code copies the whole package into its cache, including `skills/ymode/scripts/node_modules` when present (37 of 43 MB here). The helper scripts reinstall their dependencies on demand, so the copy is unnecessary but harmless.

No live GitHub PR was created, monitored, or merged. OpenCode, Gemini CLI, and Prime Agent are reached through the portable Agent Skills path and have not been verified.

The PR boundary is an instruction policy enforced by the agent and the host's permissions. The package installs no hook that technically blocks publication commands.
