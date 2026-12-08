### Opening a PR

Invoked from **Prepare for review** (`playbooks/prepare-for-review.md`) only when the user asked for a PR in this task, in the initial request or afterwards. That request carries the branch, commits, and push the PR needs, so do not ask again. Without it the work ends at the handoff, and a helper never opens a PR on its own; it returns its branch to the lead. Opening a PR does not authorize merging.

Work from an isolated checkout off trunk when writers or unrelated edits would conflict, and keep unrelated work out of it. Never reset a dirty checkout to make it usable. Once the execution policy authorizes commits, arrange them as small, landable commits. Run `/code-cleanup` over the diff before commit.

Title: `type(scope): subject`, naming a real symbol when one carries the change. Body: a one-minute briefing under 40 lines with these `##` headings in order, dropping empty ones: `## Why`, `## What changed`, `## Scope`, `## Tradeoffs` (only rejected alternatives a reviewer would otherwise ask about), `## Blast Radius`, `## Verification`. Write the title and body with `/technical-writing`, then `/deslop`.

Stack follow-ups by base branch. Open PRs ready, through the run's PR tool with `draft: false`. Without one, use `gh pr create` without `--draft`, or `origin pr create --status open` when Origin's CLI resolves the repository. Follow the host's PR linking contract. Opening a PR does not start a babysit.
