---
name: reflect
description: Spawn three parallel review subagents over the active transcript, surface learnings, and route each to a concrete edit on an existing skill. Use when the user says reflect.
---

# Reflect

Mine the current conversation for durable learnings, then route them into skill edits.

**Platform note.** Tool, subagent, model, driver, and transcript names below are operations, not one host's API. Resolve them for the current host with the [platform guide](../ymode/references/platforms.md).

Invoke when the user says "reflect" or "/reflect". Skip when the conversation is trivial, off-topic, or already covered by an existing skill the parent followed correctly. One-offs are not learnings.

## 1. Locate the active transcript

The parent finds its own transcript file before fanning out. The host's per-workspace transcript directory is listed in the platform guide (Cursor `~/.cursor/projects/<slug>/agent-transcripts/`, Claude Code `~/.claude/projects/<encoded-cwd>/`, Codex `~/.codex/sessions/` filtered on the recorded `cwd`). Use that path only. Do not glob across other workspaces' directories. That crosses workspace boundaries and reads private chats from unrelated projects.

```bash
ls -t <transcripts>/*.jsonl <transcripts>/*/*.jsonl <transcripts>/*/subagents/*.jsonl 2>/dev/null | head -10
```

Three transcript layouts on Cursor: legacy flat (`<id>.jsonl`), current nested (`<id>/<id>.jsonl`), and subagent (`<parent>/subagents/<child>.jsonl`). Claude Code keeps one flat `<id>.jsonl` per session with subagent transcripts beside it; Codex keeps one `rollout-*.jsonl` per session.

For each candidate, read the first JSONL line and check that `message.content[0].text` contains the conversation's opening user prompt. Take the matching path. If no path resolves, write a tight digest of the session and pass that instead.

## 2. Spawn three reviewers in parallel

One message, three subagent spawns, the host's general-purpose subagent type, with `model` set as below, full tool access rather than read-only. Reviewers need MCP access for context lookups (tickets, chat threads, observability traces referenced in the transcript). A read-only mode strips MCPs on hosts that have one.

Choose reasoning effort and speed only from the host's detected capabilities, per the [ymode subagent guidance](../ymode/SKILL.md#subagents). Leave unsupported controls unset.

Each reviewer and the synthesizer name a role line in `.ymode/preferences.md` and a default in [Models](#models). Set `model` to that line's value, or to the default if the file or the line is missing. Leave `model` unset when the value is `auto` or `inherit-parent`. If the agent tool rejects a configured slug, run that role on `inherit-parent` and say so.

| Lens | Role line | Prompt template |
|---|---|---|
| Judgment | `reflect judgment, divergent, synthesizer` | `references/judgment-reviewer.md` |
| Tooling | `reflect tooling` | `references/tooling-reviewer.md` |
| Divergent | `reflect judgment, divergent, synthesizer` | `references/divergent-reviewer.md` |

Pass each template verbatim, substituting the transcript path or digest where marked. Reviewers return findings in the subagent's response.

## 3. Synthesize

Spawn one synthesizer with the host's general-purpose subagent type, `model` from the `reflect judgment, divergent, synthesizer` line (default in [Models](#models)), and full tool access. It spot-verifies citations through MCP, which a read-only mode strips on hosts that have one. Pass `references/synthesizer.md` verbatim, with each reviewer's full output inlined where marked. It returns an Accepted / Rejected / Backlog list.

## 4. Structural enforcement check

Move any Accepted item that a lint rule, script, metadata flag, or runtime check would enforce more reliably to Backlog. See the **encode-lessons-in-structure** principle skill.

## 5. Apply

Present the synthesizer's full Accepted / Rejected / Backlog output and wait for explicit approval before applying any Accepted edit. The user picks the subset and may redirect routings. Skill changes affect every future agent in the org. Do not auto-apply.

File each Backlog item to your team's devex or backlog tracker without waiting. Only the Accepted list waits for approval.

Follow each approved row's Routing exactly:

- Trivial existing-skill edit (a one-line bullet, a tightened sentence, a stale fact corrected): the parent does it directly.
- Substantive existing-skill edit (a new section, a new pattern table, more than ~10 lines): hand to the host's skill-authoring skill and run its draft / test / iterate loop.
- `tune description: <skill path>` (the skill exists but didn't trigger when it should have): hand to the host's skill-authoring skill and run its description-optimization loop.
- `new skill via skill authoring: <kebab-name>`: hand creation to the host's skill-authoring skill. Do not invent the shape ad hoc.

If your environment ships a SKILL.md validator, run it on every touched skill before declaring done.

## 6. Summarize for the user

Short list, no preamble:

- Edits applied: `<skill path>`. What changed, one line each.
- New skills created: `<skill path>`. One line each (rare).
- Backlog filed to the devex tracker: `<issue title>` (`<tags>`). One line each.
- Dropped: one line per rejected finding + reason from the synthesizer.

## Models

Every role defaults to `inherit-parent`, the active session's model. A matching role line in `.ymode/preferences.md` at the project root overrides it at runtime; see `/setup-ymode`. A panel role lists one entry per subagent. Its signal comes from model diversity, so give each entry a distinct model when the host exposes more than one; when it does not, run the panel on the active model and say in the output that diversity was reduced. Model slugs are host-specific, so never hardcode another host's.

- reflect tooling: `inherit-parent`
- reflect judgment, divergent, synthesizer: `inherit-parent`
