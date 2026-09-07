# Examples

## Strict

> Here's the thing: building products is hard. Not because the technology is complex. Because people are complex. Let that sink in.

> Building products is hard. Technology is manageable. People aren't.

Throat-clearing, binary contrast, emphasis crutch.

> The launch adds file search, highlighting the team's commitment to better workflows and marking a pivotal moment for the company.

> The launch adds file search, so users can find old drafts without leaving the editor. It is the company's first paid feature.

Superficial -ing tail, puffery. The consequence and the fact came from the source; never add them.

> The scheduler is the substrate that other primitives build on. It gives us a wedge into the workflow surface and a flywheel for adoption.

> The scheduler is the base layer the other operations use. It is the first piece of the workflow API we ship, and each team that adopts it makes the next team's setup shorter.

Abstract tech metaphors.

> We cut deploy time from 40 minutes to 4 by caching the build layer. The future of shipping isn't coming. It's already here.

> We cut deploy time from 40 minutes to 4 by caching the build layer.

Fake-profound kicker, deleted not rewritten.

## Preserve versus strict on the same draft

> ok so honestly I've been thinking about this for like three weeks and I still don't have a clean answer. Here's the thing though: the reason our onboarding sucks isn't the docs. It's that nobody owns it. Not the PMs. Not eng. Not support. Nobody. And look, I get it, ownership is boring. But we literally lost two customers last month because of this, and that's not nothing. Ultimately, someone has to own it, and it might as well be me. The future of this team depends on it.

Preserve:

> ok so honestly I've been thinking about this for like three weeks and I still don't have a clean answer. Our onboarding sucks because nobody owns it. Not the PMs, not eng, not support. And I get it, ownership is boring. But we lost two customers last month because of this. Someone has to own it, and it might as well be me.

What changed:
- Throat-clearing, 1. Cut "Here's the thing though".
- Binary contrast, 1. "isn't the docs. It's that nobody owns it" became a direct statement.
- Negative listing, 1. Four fragments into one sentence.
- Adverb, 1. Cut "literally". Kept "honestly", which carries the writer's uncertainty.
- Emphasis crutch, 1. Cut "and that's not nothing".
- Recap ending and kicker, 1 each. Cut "Ultimately" and the closing line.
- Kept "ok so", "like three weeks", "sucks", "I get it". They are the writer.

Strict, for comparison:

> Nobody owns onboarding. Not the PMs, eng, or support. We lost two customers last month because of it. I will own it.

Right for a status update the agent writes. Wrong for this draft, because the writer would not recognize it.

## Surfaces

README:

> Our ORM keeps the database close at hand with SQL you can actually read and types that follow your schema. It leverages a robust query builder to ensure a seamless developer experience.

> `.toSQL()` returns the exact string sent to the database. Types come from the schema file, so a column rename fails the build instead of failing in production.

PR description:

> This PR introduces various improvements to the upload client to enhance reliability and maintainability. Comprehensive test coverage has been added. 🚀
> ## Testing
> N/A

> Adds retry with exponential backoff to `UploadClient.send`. Before this, a single 503 from the storage API failed the whole upload. Now it retries up to 5 times over about 30 seconds.
>
> Verified with `pnpm test upload` (12 tests, 3 new for the backoff schedule) and against staging with the storage API returning 503 for the first two attempts.
>
> Out of scope: resumable uploads. Tracked in #482.

Commit:

> Refactored the parser for better readability and maintainability ✨

> Split parseHeader into readMagic and readFields
>
> The old function mixed byte-level reads with field validation, which made the two v3 format bugs hard to isolate.

Agent reply:

> Great question! You're absolutely right that this is tricky. Let me break this down for you:
> ## Analysis
> - **Issue**: The retry loop skips the last chunk
> - **Fix**: Change `<` to `<=`
>
> I've gone ahead and fixed it! ✅ Let me know if you need anything else. Happy coding! 🎉

> The retry loop skipped the last chunk because the range used `<` where it needed `<=`. I changed it in `upload.ts` and the three chunk tests pass.

## Already clean

> The build fails when you rename a column because the generated types no longer match the queries in `reports.ts`. Rename the column in the schema first, run `pnpm gen`, then fix the three call sites the compiler flags.

> No AI tells found. The text states mechanisms and instructions, names its actors, and ends on the last step.
