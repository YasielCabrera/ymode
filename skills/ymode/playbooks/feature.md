### Feature

**You own the design. Plan, review, verify.** Delegate implementation. Stay in the lead.

1. Ground the affected subsystem; reuse earlier grounding and use `how` for unresolved questions.
2. Use `architect` when types, ownership, APIs, or module boundaries need a consequential design choice. Keep explicitly requested design exploration.
3. Before fan-out, record the relevant throughput decisions in the task plan:
   - **Blocking first steps.** Complete prerequisite reads or checks that determine the split before fan-out.
   - **Independent workstreams.** Disjoint files, services, or layers parallelize. Shared writes serialize.
   - **Shared mutable state.** Default to splitting the target (the **separate-before-serializing-shared-state** principle skill). Serialize only for real invariants.
   - **Smallest safe decomposition.** Use one worker when splitting adds no value. Omit dimensions that do not apply.
4. Delegate implementation to one scoped owner using the configured feature model and the host's supported delegation route. Brief file ownership, the chosen data shape, success criteria, checks, and authorization. Use **arena** for a material unresolved design competition or an explicit request, not merely because alternatives exist. If the host forbids delegation, or a delegate is forbidden to spawn, the current owner implements directly and preserves the requested independent review. Make surgical edits, re-ground upstream-derived work, and update all callers of a changed shared primitive. Keep verified changes on disk unless commits are authorized.
5. Verify on the matching surface. "Inconclusive" or wrong-surface is not a pass. Flag it.
6. Keep small, ordered, verifiable units. Create or rewrite commits only when the execution policy authorizes them; otherwise retain the local diff and evidence.
7. If the design is contested, `interrogate` before shipping.
8. Run **Prepare for review** (`playbooks/prepare-for-review.md`). Continue to **Opening a PR** only when the user asked for a PR.

Coupled feature or migration work has one owner. Fan out only when the brief and host permit useful independent outputs. Refresh the plan when a phase changes its assumptions. Use fresh workers by default, preserving costly live state under ymode's Subagents rules.

**Reply:** what you built, what you chose and why, the throughput checkpoint, open decisions. Tables for design alternatives.
