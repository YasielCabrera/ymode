### Prepare for review

**You own the handoff. Review the whole diff, strip the slop, prove it, hand it back.** Invoked at the end of every implementation playbook. A task ends here unless the user asked for a PR; then it continues into `playbooks/opening-a-pr.md`.

1. Review the full task diff yourself: staged, unstaged, and untracked files, against the base. Separate unrelated edits the user had in the tree. Check the requested behavior, the failure paths, and the seams between delegates' outputs.
2. Review the changed artifact. For code, run `/code-cleanup` and `/no-comments` when applicable and remove task scaffolding. For prose, use `/deslop` and the relevant writing guidance. For agent instructions, also validate links, skill metadata, and the decisions the rules produce. For UI changes, run the checks the [UI guide](../references/ui.md) lists for the change. Prose-only edits do not trigger code-review agents.
3. Prove it on the real artifact (the **prove-it-works** principle skill). Run required checks for the affected scope and the checks the change needs. Repeat a bug's reproduction and keep the failing-then-passing output. Instructions and docs do not require unrelated builds or E2E. A check you could not run is a gap you report, not a pass.
4. Leave a focused, reviewable, uncommitted change on the task branch or worktree, including new files. Only when commits are authorized under the [execution policy](../references/execution-policy.md), arrange them per **Commits** in `playbooks/opening-a-pr.md`. Outside a git repository, hand back the changed files and say so.
5. If the user asked for a PR in this task, continue to `playbooks/opening-a-pr.md` without asking again. Otherwise stop here. Do not ask "want me to commit?" or "want a PR?" as a routine closing question; the user knows how to ask.

**Reply:** what changed and why, which checks ran with their outcomes, what could not be verified, open decisions, and the branch or worktree path. Say the change is ready only when the evidence supports it.
