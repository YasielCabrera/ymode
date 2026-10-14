---
name: interrogate
description: "Use for \"interrogate\", \"adversarial review\", \"multi-model review\", \"challenge this\", \"stress test this code\", \"find blind spots\", or \"tear this apart\". Multiple LLM reviewers challenge changes from independent angles."
---

# Interrogate

Spawn one reviewer per configured model to adversarially review code changes. The adversarial signal comes from model diversity, not assigned personas. The deliverable is a synthesized verdict. Do NOT auto-apply changes.

**Platform note.** Tool, subagent, model, driver, and transcript names below are operations, not one host's API. Resolve them for the current host with the [platform guide](../ymode/references/platforms.md).

## Step 1, Scope

Identify what to review from context:

- If the user points at specific files or a diff, use that.
- If on a feature branch, compare with the appropriate base branch. Include the committed diff (`git diff main...HEAD`), staged changes (`git diff --cached`), unstaged changes (`git diff`), and untracked files (`git ls-files --others --exclude-standard`) in the review.
- If the user's message references recent work, gather the relevant files.

Package the diff or file contents with any surrounding context files the reviewers need to understand the code.

## Step 2, Intent

Before spawning reviewers, state the intent in one clear paragraph from the user's message, commit messages, the PR description if one exists, and the code. If you're unsure about the intent, ask the user before proceeding.

## Step 3, Spawn Reviewers

Launch all reviewers in a single message with the agent tool, one per entry on the `interrogate reviewers` line in `.ymode/preferences.md`, labeled Reviewer A, B, and so on to match the entry count. If the file or that line is missing, use the table defaults.

| Subagent | Default model |
|----------|---------------|
| Reviewer A | the active model (`inherit-parent`) |
| Reviewer B | a distinct model the host exposes, else `inherit-parent` |
| Reviewer C | a distinct model the host exposes, else `inherit-parent` |

See [Models](#models). When every reviewer ends up on one model, say so in the Reviewers section of the verdict; agreement across identical models is weaker signal.

Each reviewer uses the host's general-purpose subagent type with a read-only assignment and `model` set to its configured entry, or its table default when there is no configured line. Omit `model` for an `auto` or `inherit-parent` entry, so that reviewer runs on the parent model.

If the agent tool rejects a configured entry, run that reviewer on `inherit-parent` and say so. If it rejects a slug you chose for a table default, check the valid slugs in the agent tool's error message, pick the closest equivalent (prefer the highest-reasoning tier of the same family), spawn with it, and report the rejected slug in the handoff so the user can update `.ymode/preferences.md`. Do not block the review on the slug issue, and do not open a PR for it. Never treat an alias entry as a rejected slug or apply either fallback to it.

Read `references/reviewer-prompt.md` and fill in the same template for every reviewer with the stated intent, the diff or file contents, the rubric from `references/rubric.md`, and the code-quality lens from `references/code-quality-review.md`. Choose reasoning effort and speed only from the host's detected capabilities, per the [ymode subagent guidance](../ymode/SKILL.md#subagents). Leave unsupported controls unset.

## Step 4, Synthesize

As results come back, build a unified picture. Parse every reviewer's findings. Merge findings that describe the same issue differently, and note which models raised each one. Findings two or more models raised independently are the highest signal. Read a lone model's finding, but weight it accordingly. Note disagreements. If one model flags something and another explicitly says the opposite, that is context for the verdict.

## Step 5, Lead Judgment

You are the lead reviewer, a pragmatic senior engineer, not a neutral aggregator. Read `references/lead-judgment.md` for the full framework. Put every finding in one of four buckets, with the model(s) that raised it and a one-line rationale.

- **Act on**. Real issues affecting correctness, security, or maintainability given the actual goals. They would block a real PR.
- **Consider**. Legitimate, but you're not sure they outweigh the cost of addressing them now. Worth the user's attention.
- **Noted**. Technically valid but not actionable. Context-dependent, premature optimization, or low-impact at this stage.
- **Dismissed**. Wrong, nitpicky, or missing context, with a brief reason.

## Output Format

### Intent
> [The stated intent paragraph from Step 2]

### Reviewers
- Reviewer [label]: [model name], [N findings] (one bullet per reviewer)

### Act On
[Each: description, which models raised it, why it matters.]

### Consider
[Each: description, which models raised it, the tradeoff.]

### Noted
[Brief list.]

### Dismissed
[Each with a brief rationale.]

### Agreement Map
[Where models agreed and diverged, and what that pattern tells us.]

## Models

Every role defaults to `inherit-parent`, the active session's model. A matching role line in `.ymode/preferences.md` at the project root overrides it at runtime; see `/setup-ymode`. A panel role lists one entry per subagent. Its signal comes from model diversity, so give each entry a distinct model when the host exposes more than one; when it does not, run the panel on the active model and say in the output that diversity was reduced. Model slugs are host-specific, so never hardcode another host's.

- interrogate reviewers: three entries, `inherit-parent` each
