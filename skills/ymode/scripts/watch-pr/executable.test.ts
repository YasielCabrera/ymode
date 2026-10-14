import { expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const executable = join(import.meta.dir, "watch-pr");

function runWatcher(options: { lateThread: boolean; malformedCursor?: boolean; gate?: boolean; stack?: boolean }) {
  const directory = mkdtempSync(join(tmpdir(), "watcher-cli-"));
  const bin = join(directory, "bin");
  const calls = join(directory, "calls.jsonl");
  mkdirSync(bin);
  writeFileSync(join(bin, "gh"), `#!/usr/bin/env bun
import { appendFileSync } from "node:fs";
const args = process.argv.slice(2);
const options = ${JSON.stringify(options)};
appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + "\\n");
let result;
if (args[0] === "pr" && args[1] === "view") {
  result = { mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", reviewDecision: "APPROVED",
    headRefOid: "head", headRefName: "feature", baseRefName: "main", state: "OPEN", mergedAt: null, isDraft: false };
} else if (args[0] === "pr" && args[1] === "checks") {
  result = [{ name: options.gate ? "Code Review Gate" : "ci", state: options.gate ? "ACTION_REQUIRED" : "SUCCESS",
    bucket: options.gate ? "fail" : "pass", description: "", link: "", workflow: "" }];
} else if (args[0] === "api" && args[1] === "graphql") {
  const query = args.find((arg) => arg.startsWith("query="));
  if (query?.includes("query ReviewThreads")) {
    const pr = args.find((arg) => arg.startsWith("pr="));
    const hasLate = options.lateThread && (!options.stack || pr === "pr=2");
    const later = args.includes("after=page-2");
    const nodes = later && hasLate ? [{ id: "late-blocker", isResolved: false, comments: { nodes: [] } }] : [];
    result = { data: { repository: { pullRequest: { reviewThreads: { nodes,
      pageInfo: { hasNextPage: !later && (hasLate || options.malformedCursor === true),
        endCursor: options.malformedCursor ? null : later || !hasLate ? null : "page-2" } } } } } };
  } else if (query?.includes("query PrCommitStatuses")) {
    result = { data: { repository: { pullRequest: { commits: { nodes: [
      { commit: { oid: "head", statusCheckRollup: { state: "SUCCESS" } } },
    ] } } } } };
  }
}
if (result === undefined) throw new Error("unexpected gh call " + args.join(" "));
process.stdout.write(JSON.stringify(result));
`);
  chmodSync(join(bin, "gh"), 0o755);
  try {
    const args = ["--owner", "owner", "--repo", "repo", "--pr", "1", "--max-query-errors", "1"];
    if (options.stack) args.push("--queued-stack", "--stack-prs", "1,2");
    const result = Bun.spawnSync([process.execPath, executable, ...args], {
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    });
    const stdout = result.stdout.toString();
    const lines = stdout.trim().split("\n");
    const verdict: unknown = JSON.parse(lines.at(-1) ?? "");
    const commands = readFileSync(calls, "utf8").trim().split("\n");
    return { code: result.exitCode, stderr: result.stderr.toString(), verdict, commands };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("the executable blocks on a review thread from the second GraphQL page", () => {
  const result = runWatcher({ lateThread: true });
  expect(result.code, result.stderr + JSON.stringify(result.verdict)).toBe(3);
  expect(result.verdict).toMatchObject({ kind: "BLOCKER", blocker: { kind: "review-threads", threads: [{ id: "late-blocker" }] } });
  expect(result.commands.filter((command) => command.includes("query ReviewThreads"))).toHaveLength(2);
  expect(result.commands.some((command) => command.includes("after=page-2"))).toBe(true);
});

test("the queued stack executable blocks on an upstack thread before waiting on its frontier", () => {
  const result = runWatcher({ lateThread: true, stack: true });
  expect(result.code, result.stderr + JSON.stringify(result.verdict)).toBe(3);
  expect(result.verdict).toMatchObject({ kind: "BLOCKER", blocker: { kind: "review-threads", pr: { number: 2 } } });
});

test("the executable reports a malformed cursor as a query blocker", () => {
  const result = runWatcher({ lateThread: false, malformedCursor: true });
  expect(result.code, result.stderr + JSON.stringify(result.verdict)).toBe(7);
  expect(result.verdict).toMatchObject({ kind: "BLOCKER", blocker: { kind: "status-query" } });
});

test("the executable ignores the owner action check without hiding the forge merge state", () => {
  const result = runWatcher({ lateThread: false, gate: true });
  expect(result.code, result.stderr + JSON.stringify(result.verdict)).toBe(0);
  expect(result.verdict).toMatchObject({ kind: "READY" });
});
