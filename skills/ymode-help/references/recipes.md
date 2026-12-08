# Ymode recipes

Invoke `ymode` through the current host, then describe the task. These prompts state an outcome and its verification.

```text
Fix the import failing on an empty data directory. Reproduce it, correct the cause, and verify a fresh startup. Leave the result uncommitted.
```

```text
Explain how the PR watcher decides that a stack is ready. Trace the current code and point out any conditions it cannot observe.
```

```text
Compare three approaches to this parser change. Use the same inputs and success criteria for each, then combine the strongest implementation.
```

```text
Plan this migration in verifiable phases. Preserve the existing behavior and record the proof for each phase. Stop after the plan.
```

```text
Prove that a job is never processed twice in the queue module, even when workers retry or crash mid-step. Generate a formal verification skill for it and report any counterexample.
```

```text
/reframe A tool that replays a user's session to find where the UI first went wrong.
```

```text
/no-prose skills/ and AGENTS.md. Encode what a check can enforce, then stop before the ablation and report what prose survives.
```

```text
Implement this change and commit it locally after verification. Do not push or open a PR.
```

```text
Implement this change and open a PR after review and verification. Leave merging to me.
```

```text
Run until the requested checks pass. Keep logs and recoverable checkpoints on disk, with no commits or PRs.
```

Use the [execution policy](../../ymode/references/execution-policy.md) to interpret Git authorization. Use the [platform guide](../../ymode/references/platforms.md) for the host's tools and installed skill paths.
