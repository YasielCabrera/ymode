# deslop

Cut AI tells from any writing without flattening the writer's voice. One job, one pass.

## Use

```
/deslop <paste your draft>
/deslop strict <paste your draft>
/deslop README.md
```

deslop does not trigger on its own in Cursor or Claude Code. It runs when you type `/deslop`, or when a mode skill routes prose to it. To wire it into a mode, add one line to the mode's rules: "Any prose surface, including your reply, goes through the **deslop** skill." Every reply, doc, PR description, and commit the agent writes then gets the strict pass, and every draft you hand it gets the voice-preserving pass. Say "strict" or "keep my voice" to override either, once or for the session.

## Files

```
deslop/
├── SKILL.md                  # the whole everyday path: stance, process, output, 39 patterns, surfaces
├── references/
│   ├── catalog.md            # full variant and word lists; read for drafts over a page
│   └── examples.md           # before and after pairs and a sample What changed
├── agents/openai.yaml        # Codex display metadata; ignored elsewhere
└── README.md
```

SKILL.md alone covers the agent's own writing and short drafts, so an always-on mode loads about 1,700 words per invocation. The references load only when the process calls for them.

## Compatibility

Works unchanged in Cursor, Codex, and Claude Code.

- Frontmatter uses `name`, `description`, and `disable-model-invocation`. The first two are the Agent Skills standard. The third is honored by Cursor and Claude Code, where it keeps the skill out of the auto-trigger list so its description costs no context per turn. Codex ignores it, so there the "Must always apply" description lets the skill trigger on prose work by itself. Both are the intended behavior.
- `agents/openai.yaml` is Codex display metadata. Cursor and Claude Code ignore the file.
- The skill body names no tools, subagent types, or harness commands. File references are relative paths.
- Install: Cursor plugin `skills/`, Claude Code `.claude/skills/deslop/` or a plugin `skills/`, Codex `.codex/skills/deslop/` or a plugin `skills/`.
