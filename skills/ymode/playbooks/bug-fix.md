### Bug fix

**You own this task. Reproduce, fix, verify.** Handle a narrow fix directly. Delegate useful independent work or requested review through the host's supported route, preserving explicit models and settings.

Be scientific. Every shipped line traces to runtime evidence. Belt-and-suspenders that "might help" is a hypothesis, not a fix. It does not ship. When evidence refutes a hypothesis, revert what it motivated. The smallest change the evidence justifies ships, nothing more.

1. Reproduce it yourself on the matching surface via the host's CLI or UI driver skill (platform guide, Verification drivers), even when a debug or instrumentation protocol says to ask the user to reproduce. Ask the user only with a stated, specific reason the control surface cannot reach the target, and only after driving it as far as it goes. If it won't reproduce directly, synthesize the trigger, tighten conditions, or instrument until it fires.
2. Narrow the cause with hypotheses and runtime evidence. Reuse existing grounding; trace the affected subsystem for unresolved flow and use `why` when regression history matters. Instrument unclear state and inspect actual output. Keep a hypothesis log for a long hunt; use recurring host loops only when authorized. Confirm the mechanism before choosing the fix.
3. Plan the smallest justified fix. Use `architect` for a consequential type, API, ownership, or module-boundary decision. When delegation earns its cost or is requested, brief one implementation owner with the configured bug-fix role, scope, evidence, and checks. Otherwise implement directly.
4. Verify on the same surface. The original repro now passes. "Inconclusive" or wrong-surface is not a pass. Flag it. Unit tests show branch behavior, not bug absence.
5. When commits are authorized, stage them so the failing repro precedes the fix in git history. Otherwise retain the failing-then-passing evidence and local diff without committing. See the **tdd** skill for the failing-test-first cadence when the bug has a cheap local test path. Skip it when the test would be expensive, integration-heavy, or unclear.
   This is the canonical **sequence-verifiable-units** principle skill, the failing test first and the fix on top.
6. Run **Prepare for review** (`playbooks/prepare-for-review.md`). Continue to **Opening a PR** only when the user asked for a PR.

**Reply:** what was broken, root cause, fix, and failing-then-passing verification. Include a short output excerpt when useful and link retained raw evidence.
