---
name: babysit
description: Drive an open PR or stack to merge-ready, clearing conflicts, review threads, and CI. Use for /babysit, "babysit this", "get it green", or "check on PR X". Never merges on its own.
---

# Babysit

Standalone entry point for the ymode **Babysit** playbook. Follow the [Babysit playbook](../ymode/playbooks/babysit.md) in full: its step 1 owns the request-to-mode mapping (`drive`, `background`, `threads-only`, `check`), and its step 9 owns where the human's call begins. Inside a ymode run the playbook is already routed; this skill exists for the direct `/babysit` request.

Babysitting never authorizes merging, arming merge-when-ready, or opening a new PR. A request to land or ship routes to the [Shipping playbook](../ymode/playbooks/shipping.md). Triage review-bot comments per the [triage reference](../ymode/references/bugbot-triage.md).
