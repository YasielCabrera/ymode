import { expect, it } from "bun:test";
import { readAllReviewThreads, WatcherQueryError } from "./github.ts";

const page = (nodes: unknown[], hasNextPage: boolean, endCursor: string | null) => ({
  data: { repository: { pullRequest: { reviewThreads: { nodes, pageInfo: { hasNextPage, endCursor } } } } },
});

it("keeps an unresolved thread after a full first page of resolved threads", async () => {
  const cursors: (string | null)[] = [];
  const resolved = Array.from({ length: 100 }, (_, i) => ({ id: `resolved-${i}`, isResolved: true, comments: { nodes: [] } }));
  const threads = await readAllReviewThreads(async (after) => {
    cursors.push(after);
    return after === null
      ? page(resolved, true, "page-2")
      : page([{ id: "blocking-thread", isResolved: false, comments: { nodes: [] } }], false, null);
  });
  expect(cursors).toEqual([null, "page-2"]);
  expect(threads.map((thread) => thread.id)).toEqual(["blocking-thread"]);
});

it("fails when pagination claims another page without advancing", async () => {
  await expect(readAllReviewThreads(async () => page([], true, "same-cursor")))
    .rejects.toBeInstanceOf(WatcherQueryError);
});

it("fails when pagination metadata is missing instead of claiming complete coverage", async () => {
  await expect(readAllReviewThreads(async () => ({
    data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } },
  }))).rejects.toBeInstanceOf(WatcherQueryError);
});
