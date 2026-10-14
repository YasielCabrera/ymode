import { expect, it } from "bun:test";
import { parseReviewThreadPage, resolveReviewThreads, WatcherQueryError } from "./github.ts";
import { fakeReader } from "./fakes.test-helper.ts";
import { parsePrNumber } from "./types.ts";

const context = { owner: "owner", repo: "repo", number: parsePrNumber(42) };
const readThreads = (readPage: (after: string | null) => Promise<unknown>) =>
  resolveReviewThreads({
    ...fakeReader(),
    async reviewThreadPage(_context, after) {
      return parseReviewThreadPage(await readPage(after));
    },
  }, context);

const page = (nodes: unknown[], hasNextPage: boolean, endCursor: string | null) => ({
  data: { repository: { pullRequest: { reviewThreads: { nodes, pageInfo: { hasNextPage, endCursor } } } } },
});

it("keeps an unresolved thread after a full first page of resolved threads", async () => {
  const cursors: (string | null)[] = [];
  const resolved = Array.from({ length: 100 }, (_, i) => ({ id: `resolved-${i}`, isResolved: true, comments: { nodes: [] } }));
  const threads = await readThreads(async (after) => {
    cursors.push(after);
    return after === null
      ? page(resolved, true, "page-2")
      : page([{ id: "blocking-thread", isResolved: false, comments: { nodes: [] } }], false, null);
  });
  expect(cursors).toEqual([null, "page-2"]);
  expect(threads.map((thread) => thread.id)).toEqual(["blocking-thread"]);
});

it("fails when pagination claims another page without advancing", async () => {
  await expect(readThreads(async () => page([], true, "same-cursor")))
    .rejects.toBeInstanceOf(WatcherQueryError);
});

it("fails when pagination metadata is missing instead of claiming complete coverage", async () => {
  await expect(readThreads(async () => ({
    data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } },
  }))).rejects.toBeInstanceOf(WatcherQueryError);
});

it("rejects an older cursor reused after an intervening page", async () => {
  let reads = 0;
  await expect(readThreads(async () => {
    reads++;
    return page([], true, reads === 2 ? "second" : "first");
  })).rejects.toBeInstanceOf(WatcherQueryError);
  expect(reads).toBe(3);
});

it("rejects a missing or empty next-page cursor", async () => {
  for (const cursor of [null, ""]) {
    await expect(readThreads(async () => page([], true, cursor)))
      .rejects.toBeInstanceOf(WatcherQueryError);
  }
});
