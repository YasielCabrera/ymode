---
name: principle-guard-the-context-window
description: "Apply when context is filling up: large outputs, long files, repeated reads, fan-out planning. Route bulk to subagents; keep summaries in the main thread, not raw payloads."
---

# Guard the Context Window

**Why:** Context overflow degrades reasoning quality, creates compression artifacts, and halts progress.

**Pattern:**
- Route large payloads to isolated readers and keep summaries in the lead context. When delegation is unavailable or disallowed, read only the bounded slices needed for the decision.
- **Size phases and cap scope.** Limit files per phase, set turn budgets, account for mechanism costs.
