import { expect, it } from "bun:test";
import { fakeReader } from "./fakes.test-helper.ts";
import { classifyPr, readSnapshot } from "./policy.ts";
import { parsePrNumber } from "./types.ts";
import type { PullRequestFacts } from "./types.ts";

const context = { owner: "owner", repo: "repo", number: parsePrNumber(1) };

const blockedFacts: Partial<PullRequestFacts>[] = [
  { mergeable: "UNKNOWN", mergeStateStatus: "UNKNOWN" },
  { mergeStateStatus: "BLOCKED", reviewDecision: "REVIEW_REQUIRED" },
  { mergeStateStatus: "BEHIND" },
  { mergeStateStatus: "UNSTABLE" },
  { mergeStateStatus: "HAS_HOOKS" },
  { mergeStateStatus: "BLOCKED" },
];

for (const facts of blockedFacts) {
  it(`does not report ready with passing checks and ${JSON.stringify(facts)}`, async () => {
    const snapshot = await readSnapshot({
      reader: fakeReader({ facts }), context, pendingHistory: "include", allowDraft: false,
    });
    expect(classifyPr(snapshot).kind).toBe("blocker");
  });
}

it("reports ready when the current forge state and checks pass", async () => {
  const snapshot = await readSnapshot({
    reader: fakeReader(), context, pendingHistory: "include", allowDraft: false,
  });
  expect(classifyPr(snapshot).kind).toBe("ready");
});
