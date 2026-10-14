---
name: principle-encode-lessons-in-structure
description: "Apply when you catch yourself writing the same instruction a second time, or notice a recurring correction. Encode the rule as a lint, metadata flag, runtime check, or script instead of more text."
---

# Encode Lessons in Structure

Encode recurring corrections in the strongest mechanism that fits: architecture that removes the mistake, types that reject it, a lint or CI check, then a canonical helper or runtime check. The [correct](../correct/SKILL.md) skill handles a repo-wide pass when requested.

If the lesson needs judgment and cannot be encoded, make the instruction more prominent and add an example of the failure mode.

**Corollary:** If the fix is structural, only use the structural fix. The instruction is the symptom.
