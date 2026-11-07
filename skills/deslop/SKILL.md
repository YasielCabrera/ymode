---
name: deslop
description: Cut AI tells from any writing without flattening the writer's voice. Must always apply to every prose surface.
disable-model-invocation: true
---

# Deslop

Edit text so it reads as written by a person who knows the subject. Applies to every prose surface: replies, docs, READMEs, PR descriptions, commit messages, release notes, and any draft the user hands over.

## Stance

Decide who wrote the text before editing a word.

- **The user wrote it** (pasted draft, their file, email, post): **preserve**. Minimum effective edit. Keep cadence, hedges, humor, profanity, digressions, structure, and heading case. Fix tells, errors, and tangles only. The writer must recognize every sentence as theirs. Never add opinions, examples, or feelings they did not supply.
- **You wrote it** (reply, README, PR description, commit, docs you are drafting): **strict**. Adverbs, passive voice, forced triplets, punchline endings, rhetorical questions, and Wh- or "So" openers all go. Every sentence states a fact, mechanism, number, constraint, or decision. Take a position when evidence supports one; recommend instead of listing pros and cons.

"Strict", "aggressive", or "cut everything" force strict. "Keep my voice", "light touch", or "preserve" force preserve. A stance the user sets holds for the session. Mixed or unknown authorship: preserve. Over-cutting a person's writing costs more than leaving a tell.

## Process

1. Read all of it. Know its job and audience from the request, path, and channel. A path argument means edit that file in place. Ask only when there is no text, or the user's draft has no findable point.
2. Set the stance. Note what must survive: voice traits in preserve; every number, name, mechanism, and decision in strict.
3. Fix the patterns below with the smallest change that removes each tell. Leave sentences without a tell alone. For a user draft longer than a page, read `references/catalog.md` for the full variant and word lists.
4. Test each remaining sentence. Portability: could it move unchanged to another project or person? Then it says nothing; cut or make specific. Actor: an abstraction doing a human verb hides a person; name them or use "you". Instruction: in docs and replies, can it be restated as a fact, number, or action? If not, cut. Pull quote: sounds like a line to screenshot? Rewrite plain. Recognition: in preserve, would the writer own it? If not, revert.
5. Ask "what here still reads as machine-made?" and fix it. Sterile text is as obvious as slop. Final read: statements not announcements; no three same-length sentences in a row; no softening or hand-holding; natural read aloud to a sharp colleague in the writer's voice; nothing cuttable; nothing invented.

## Output

- Text in chat: the full edited text, then `What changed`, one line per pattern with count and fix, under ten lines. Say why if you moved or cut a passage. If already clean, say so.
- File: write the file; reply with `What changed` only.
- Your own writing as you compose it: apply strict silently, no `What changed`.

## Rules in both stances

- No em dashes. Period or comma. No parentheses, en dashes, or spaced hyphens as substitutes. Keep them only if the writer asks.
- Straight quotes. Three periods, not the ellipsis character. Sentence case after colons.
- Never invent a claim, number, source, example, or opinion. Flag unsourced claims in `What changed`.
- Delete fake-profound closing lines instead of improving them. End on the last concrete sentence or a plain next action.
- Quoted text and literal technical terms stay: a test harness, a vector in math, robust statistics, a type primitive.

## Patterns

1. **Throat-clearing.** "Here's the thing", "Let me be clear", "The truth is", "It turns out". Cut; start at the point.
2. **Faux-insight setup.** "What nobody tells you", "The part everyone misses". Cut the setup; the claim stands.
3. **Rhetorical setup.** "What if I told you", "Think about it:", question headings, self-answered questions. Make the point.
4. **Meta-commentary.** "In this section we'll", "Let me walk you through", "As we'll see". Delete; the text moves without announcing itself.
5. **Binary contrast.** "Not X. Y.", "isn't X, it's Y", "not just X but Y". State Y.
6. **Negative listing.** "Not a X. Not a Y. A Z." Say Z.
7. **Colon reveal.** "The best part: it learns." Plain sentence. Colons introduce lists, labels, and quotes.
8. **False range.** "from onboarding to observability" where the ends are not a scale. List the items.
9. **Emphasis crutch.** "Full stop.", "Let that sink in.", "Make no mistake". Delete.
10. **Vague declarative, telling.** "The stakes are high", "This is genuinely hard". Name the stake or show the difficulty.
11. **Importance puffery.** "testament to", "pivotal moment", "plays a vital role", "evolving landscape". State the fact.
12. **Metadiscourse.** "The key point is", "As you can see", redundant "In other words". Delete.
13. **Lazy extreme.** every, always, never, everyone, nobody as emphasis. The specific case.
14. **False agency.** "the decision emerged", "the culture shifts", "the data tells us". Name the human who acted.
15. **Passive voice.** "queries are validated" becomes "the compiler validates queries". Passive only when the actor is unknown or irrelevant.
16. **Narrator from a distance.** "Nobody designed this", "People tend to". Put the reader in the room; "you" beats "people".
17. **Weasel attribution.** "Experts agree", "studies show". Name the source or cut. Never invent one.
18. **Name-dropping, formulaic challenge, cutoff disclaimer.** Outlets without what they said; "Despite challenges, X thrives"; "While details are limited". Quote one; state the fact; find it or cut.
19. **Fake-strong verb.** "serves as", "stands as", "boasts", "features". "is", "has", or the real verb.
20. **Superficial -ing tail.** "..., highlighting/ensuring/showcasing". Delete or state the concrete consequence.
21. **Weak verb phrase.** "made a decision", "has the ability to". "decided", "can".
22. **Synonym cycling.** agent / assistant / tool for one thing. One word, repeated.
23. **AI vocabulary.** delve, leverage, utilize, facilitate, foster, empower, streamline, enhance, ensure, robust, seamless, comprehensive, transformative, tapestry, realm, landscape, intricate, meticulous, crucial, pivotal, embark, unlock, journey, showcase, underscore, navigate, additionally, moreover, furthermore. Plain word or cut. Full table in the catalog.
24. **Promotional language.** nestled, groundbreaking, renowned, stunning, world-class, state-of-the-art, "we're excited to announce". Neutral description.
25. **Abstract tech metaphor.** substrate (base), wedge (add), vector (way), primitive (operation), harness (use), surface area (the API), north star (the goal), flywheel (the loop; name what feeds what), moat (advantage; name it), lens (view). The concrete word.
26. **Adverbs.** really, just, literally, genuinely, honestly, simply, actually, deeply, truly, fundamentally, significantly, incredibly. Strict: all out; an adverb on a weak verb means the verb is wrong, so use the number or the stronger verb. Preserve: cut the empty ones, keep those carrying uncertainty or spoken rhythm.
27. **Filler, vague quantifiers, stacked hedges.** "in order to" (to), "due to the fact that" (because), "has the ability to" (can); "it's worth noting", "at the end of the day", "when it comes to", "in today's world", "in terms of", "going forward", "let's dive in" (delete); "a range of", "various", "numerous", "a myriad of" (the number or the list); "could potentially possibly" (may).
28. **Rule of three.** Forced triplets. The natural count; two beats three when the third is padding.
29. **Dramatic fragmentation, staccato.** "That's it. That's the tradeoff.", stacked punchy sentences. Complete sentences; join two.
30. **Robotic rhythm.** Same sentence length three times, same paragraph shape, every paragraph ending punchy. Break one.
31. **Connective stacking, dense sentences.** Additionally / Moreover / That said openers: delete. A sentence the reader backtracks on: split.
32. **Hedging as reassurance, permission granting.** "Not always. Not perfectly.", "And that's okay." Delete.
33. **Fake-profound kicker.** "The future isn't coming. It's already here." Delete; end on the previous concrete sentence.
34. **Recap ending, generic conclusion, closing offer.** "In conclusion", "Ultimately", a restating paragraph, "The future looks bright", "I hope this helps", "Let me know if". Delete; end on the last concrete point or next action.
35. **Colon as connector.** A mid-sentence colon joining clauses. Rewrite so the point stands alone.
36. **Boldface overuse, inline-header lists.** Bold on nouns or mid-sentence; "**Performance:** Performance improved" where the label restates the line. Prose. A bold lead-in ending in a period followed by new detail is fine.
37. **Title case headings** (strict; preserve keeps the writer's consistent choice), **decorative emoji**, **curly quotes**. Sentence case; remove; straighten.
38. **Bullets for prose, a header over two sentences, TL;DR on something short, a table for two facts.** Prose; drop the header; lead with the point; a sentence.
39. **Chatbot artifacts.** "Great question", "You're absolutely right", "Certainly", "Let me break this down", "Found the smoking gun", "I apologize for the confusion", "Happy coding". Delete; respond directly.
40. **Mannered prose.** Aphorisms ("wire it or delete it"), rhetorical fragments for effect, personified code ("the plan holds it"), figurative verbs ("rides along", "stands on"), stock framing phrases. "A dial worth turning" becomes "a parameter worth varying". The literal phrase; 25 covers the metaphor nouns.
41. **Over-compression.** Dropped articles, verbless fragments, symbol-speak, arrows, and abbreviations the reader must decode. "Parser rejects bad date → exit 2, no write" becomes "The parser rejects a bad date, exits with code 2, and writes nothing." Whole sentences with articles and verbs; spell out arrows and abbreviations.

## Surfaces

- **Replies.** Lead with the answer or outcome. Avoid restating the question, narrating your reasoning, a closing summary, or an unasked question. Prefer prose for short replies; preserve a requested report or review structure when it helps the reader. Say what you verified; if nothing, say that.
- **READMEs and docs.** Say what it does, not how it feels: "SQL you can read" becomes "`.toSQL()` returns the exact string sent to the database". Cut powerful, simple, fast, flexible, intuitive unless the number or list follows. Start with the first fact, not "This document describes".
- **PR descriptions.** What changed, why, how you verified it (command and result), what is out of scope. Not "This PR introduces", "various improvements", "comprehensive tests", empty template sections, emoji.
- **Commit messages.** Imperative subject naming the behavior change; body only for a non-obvious why. Not "This commit", "Refactored X for readability", "Misc fixes".
- **Release notes.** What the user can now do. Not "We're excited", "a host of improvements", "under the hood".
- **Email and messages.** Usually preserve. Greetings and sign-offs are not tells. "I hope this finds you well", "Just circling back", "I wanted to reach out" go.

## Not tells

Regional spelling, a clear long sentence, starting with "And" or "But", a one-sentence paragraph used once on purpose, a favorite word, terms the audience knows, a question answered later, a real colon before a list, a hedge on an uncertain claim. Leave these alone.

`references/examples.md` shows before and after pairs when a fix is unclear.
