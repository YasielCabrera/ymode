# Prompting ymode

Describe the desired outcome, the problem, and the constraints that matter. Leave implementation choices open when they do not affect the result.

- "Restate the goal and problem before starting" uses `in-your-own-words`.
- "Sharpen this prompt" returns a deeper rewritten prompt to send, with expert methods, raw sources, and an outside check. It does not do the task.
- "Show how this works before changing it" asks for source-grounded investigation through `how`.
- "Prove it on the real artifact" asks for observed behavior, rather than a compilation claim.
- "Keep the user's voice" puts prose editing in deslop's preserve stance.
- "Catch me up on this chat" uses `ketchup`; recovering previous conversations uses `recall`.

"Keep going," "work overnight," and "be fully autonomous" authorize completing the requested work. They leave the commit and PR boundary unchanged. Say "commit these changes" for local commits, or "implement this and open a PR" for publication. A PR request does not authorize merging.

When a run drifts, name the failed result and the evidence that would show it works. For a repeated correction, ask `correct` to enforce the behavior through architecture, types, lint, or a test.
