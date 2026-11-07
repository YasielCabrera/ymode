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

Launch three reviewers through the host's supported delegation route, batched within capacity, with roles set below. Use full tool access where a read-only mode strips MCPs, but give a read-only assignment. Reviewers need context lookups for tickets, chat threads, or traces referenced in the transcript.

Choose reasoning effort and speed only from the host's detected capabilities, per the [ymode subagent guidance](../ymode/SKILL.md#subagents). Leave unsupported controls unset.

Resolve reviewer and synthesizer roles through the shared [model policy](../ymode/references/platforms.md#models). An unavailable required model is a reported gap, not fallback permission.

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

Present the synthesizer's Accepted / Rejected / Backlog output. For a reflection-only request, obtain approval before applying skill changes. If the current request already authorizes those edits, apply them within that scope without asking again.

Keep Backlog items in the handoff. File them to a tracker only when the task authorizes that publication.

Edit the maintained skill source and identify its destination in the proposal. Treat plugin caches as deployment outputs; synchronize them through the maintained installer or harness adapter. Avoid duplicate standalone copies. Commits, pushes, and PRs follow the execution policy.

Never edit a skill under the host's installed plugin cache, because an update replaces it. When no maintained source is reachable, propose the edit with its destination, `<skill>/` under the host's project or user skills directory from the [platform guide](../ymode/references/platforms.md), and copy the skill there only once the edit is approved.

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
- Backlog: retained items, with tracker links only when publication was authorized.
- Dropped: one line per rejected finding + reason from the synthesizer.

## Models

Use the shared [model policy](../ymode/references/platforms.md#models) for precedence, host capabilities, inheritance, and unavailable required models. The role names and defaults below apply only when no task or project choice overrides them.

- reflect tooling: `inherit-parent`
- reflect judgment, divergent, synthesizer: `inherit-parent`
