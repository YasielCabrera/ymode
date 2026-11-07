import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = join(import.meta.dir, "worktree-audit.sh");

function git(repo: string, ...args: string[]): string {
  const result = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout.trim();
}

function fixture(operation: (f: { root: string; repo: string; wt: string; home: string; bin: string }) => void) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "audit helpers ")));
  const repo = join(root, "main project");
  const wt = join(root, "worktree with spaces");
  const home = join(root, "home");
  const bin = join(root, "bin");
  for (const path of [repo, home, bin]) mkdirSync(path);
  git(repo, "init", "-q", "-b", "trunk");
  git(repo, "config", "user.name", "Fixture");
  git(repo, "config", "user.email", "fixture@example.invalid");
  git(repo, "commit", "--allow-empty", "-qm", "Initial");
  git(repo, "worktree", "add", "-q", "-b", "feature", wt);
  for (const forge of ["gh", "origin"]) {
    writeFileSync(join(bin, forge), "#!/usr/bin/env bash\nexit 1\n");
    chmodSync(join(bin, forge), 0o755);
  }
  try {
    operation({ root, repo, wt, home, bin });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

type Fixture = Parameters<Parameters<typeof fixture>[0]>[0];

function audit(f: Fixture, args: readonly string[] = ["-b", "trunk"], path = `${f.bin}:${process.env.PATH}`) {
  const result = spawnSync("bash", [script, ...args, f.repo], {
    encoding: "utf8",
    env: { ...process.env, HOME: f.home, PATH: path, PR_DATA: join(f.root, "prs.json") },
  });
  const [header = [], ...values] = result.stdout.split("\n")
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("\t"));
  const rows = values.map((row) => Object.fromEntries(header.map((name, i) => [name, row[i]])));
  return { ...result, rows };
}

function forge(f: Fixture, name: "gh" | "origin", output: unknown) {
  writeFileSync(join(f.root, "prs.json"), JSON.stringify(output));
  writeFileSync(join(f.bin, name), '#!/usr/bin/env bash\ncat "$PR_DATA"\n');
  chmodSync(join(f.bin, name), 0o755);
}

function transcript(path: string, contents: string) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, contents);
}

function unixTools(f: Fixture, omit: readonly string[] = []): string {
  const path = join(f.root, "unix tools");
  mkdirSync(path);
  for (const name of ["bash", "git", "sed", "head", "date", "jq", "mktemp", "rm", "du", "awk", "grep", "find", "stat", "sort"]) {
    if (omit.includes(name)) continue;
    const command = spawnSync("/bin/sh", ["-c", 'command -v "$1"', "sh", name], { encoding: "utf8" });
    if (command.status !== 0 || !command.stdout.trim().startsWith("/")) throw new Error(`Missing Unix tool: ${name}`);
    symlinkSync(command.stdout.trim(), join(path, name));
  }
  return path;
}

test("uses origin/HEAD before main and master, and fetches an explicit remote base", () => fixture((f) => {
  writeFileSync(join(f.wt, "feature.txt"), "feature");
  git(f.wt, "add", ".");
  git(f.wt, "commit", "-qm", "Feature");
  git(f.repo, "branch", "integration", "feature");
  const remote = join(f.root, "remote.git");
  git(f.repo, "clone", "--bare", "-q", f.repo, remote);
  git(f.repo, "remote", "add", "origin", remote);
  git(f.repo, "update-ref", "refs/remotes/origin/trunk", "trunk");
  git(f.repo, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk");
  const defaultBase = audit(f, []);
  expect(defaultBase.status, defaultBase.stderr).toBe(0);
  expect(defaultBase.stdout).toContain("# base: origin/trunk");
  expect(defaultBase.rows[0].ANCESTOR).toBe("no");
  const override = audit(f, ["--base", "origin/integration"]);
  expect(override.status, override.stderr).toBe(0);
  expect(override.stdout).toContain("# base: origin/integration");
  expect(override.rows[0].ANCESTOR).toBe("YES");
  expect(git(f.repo, "rev-parse", "refs/remotes/origin/integration")).toBe(git(f.wt, "rev-parse", "HEAD"));
}));

test("falls back to origin/main or origin/master and rejects missing bases", () => fixture((f) => {
  const missing = audit(f, []);
  expect(missing.status).toBe(1);
  expect(missing.stderr).toContain("pass -b <ref>");
  for (const branch of ["main", "master"]) {
    git(f.repo, "update-ref", `refs/remotes/origin/${branch}`, "HEAD");
    const result = audit(f, []);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(`# base: origin/${branch}`);
    git(f.repo, "update-ref", "-d", `refs/remotes/origin/${branch}`);
  }
  const invalid = audit(f, ["-b", "missing"]);
  expect(invalid.status).toBe(1);
  expect(invalid.stderr).toContain("base ref not found: missing");
  expect(audit(f, ["-b", "--all"]).status).toBe(2);
}));

test("normalizes Origin drafts and holds an open PR ahead of stale closed rows", () => fixture((f) => {
  forge(f, "origin", [
    { number: 1, status: "closed", headRef: "feature" },
    { number: 2, status: "draft", headRef: "feature" },
  ]);
  const result = audit(f);
  expect(result.status, result.stderr).toBe(0);
  expect(result.rows[0]).toMatchObject({ PR: "#2/draft", BUCKET: "hold-open-pr", WORKTREE: f.wt });
}));

test("falls back to GitHub when Origin returns malformed or unknown states", () => fixture((f) => {
  forge(f, "gh", [{ number: 3, state: "OPEN", headRefName: "feature" }]);
  const ghData = join(f.root, "gh.json");
  writeFileSync(ghData, readFileSync(join(f.root, "prs.json")));
  writeFileSync(join(f.bin, "gh"), '#!/usr/bin/env bash\ncat "${PR_DATA%/*}/gh.json"\n');
  for (const originData of ["broken", [{ number: 4, status: "future", headRef: "feature" }]]) {
    forge(f, "origin", originData);
    const result = audit(f);
    expect(result.status, result.stderr).toBe(0);
    expect(result.rows[0]).toMatchObject({ PR: "#3/open", BUCKET: "hold-open-pr" });
  }
}));

test("finds recent worktree transcripts only in the owning host workspace", () => {
  for (const host of ["cursor", "claude", "codex"] as const) fixture((f) => {
    const slug = f.wt.slice(1).replaceAll("/", "-");
    const scoped = host === "cursor"
      ? join(f.home, ".cursor", "projects", slug, "agent-transcripts", "session.jsonl")
      : host === "claude"
        ? join(f.home, ".claude", "projects", f.wt.replaceAll(/[^A-Za-z0-9]/g, "-"), "session.jsonl")
        : join(f.home, ".codex", "sessions", "2026", "10", "14", "rollout-scoped.jsonl");
    const unrelated = host === "cursor"
      ? join(f.home, ".cursor", "projects", "unrelated", "agent-transcripts", "session.jsonl")
      : host === "claude"
        ? join(f.home, ".claude", "projects", "-unrelated", "session.jsonl")
        : join(f.home, ".codex", "sessions", "2026", "10", "14", "rollout-unrelated.jsonl");
    const metadata = (cwd: string) => `${JSON.stringify({ type: "session_meta", payload: { cwd } })}\n`;
    transcript(unrelated, metadata("/unrelated") + JSON.stringify({ path: `${f.wt}/file.ts` }));
    const outside = audit(f);
    expect(outside.status, outside.stderr).toBe(0);
    expect(outside.rows[0].LAST_CHAT).toBe("-");
    expect(outside.rows[0].BUCKET).toBe("verify-usage");
    transcript(scoped, metadata(f.wt) + JSON.stringify({ path: `${f.wt}/file.ts` }));
    const inside = audit(f);
    expect(inside.status, inside.stderr).toBe(0);
    expect(inside.rows[0].LAST_CHAT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(inside.rows[0].BUCKET).toBe("verify-recent-chat");
  });
}, 30_000);

test("keeps dirty and untracked files while reporting their inventory", () => fixture((f) => {
  writeFileSync(join(f.wt, "tracked.txt"), "first");
  git(f.wt, "add", ".");
  git(f.wt, "commit", "-qm", "Track");
  writeFileSync(join(f.wt, "tracked.txt"), "second");
  writeFileSync(join(f.wt, "notes.txt"), "Keep this");
  const result = audit(f);
  expect(result.status, result.stderr).toBe(0);
  expect(result.rows[0]).toMatchObject({ DIRTY: "wip:1", BUCKET: "hold-wip" });
  expect(readFileSync(join(f.wt, "tracked.txt"), "utf8")).toBe("second");
  expect(readFileSync(join(f.wt, "notes.txt"), "utf8")).toBe("Keep this");
}));

test("holds untracked work even when the branch is an ancestor of the base", () => fixture((f) => {
  writeFileSync(join(f.wt, "new feature.mjs"), "export const value = 42;\n");
  const result = audit(f);
  expect(result.status, result.stderr).toBe(0);
  expect(result.rows[0]).toMatchObject({ ANCESTOR: "YES", DIRTY: "untracked:1", BUCKET: "hold-untracked" });
  expect(readFileSync(join(f.wt, "new feature.mjs"), "utf8")).toBe("export const value = 42;\n");
}));

test("finds scoped transcripts when ripgrep is unavailable", () => fixture((f) => {
  const path = unixTools(f);
  for (const host of ["cursor", "claude", "codex"] as const) {
    const slug = f.wt.slice(1).replaceAll("/", "-");
    const file = host === "cursor"
      ? join(f.home, ".cursor", "projects", slug, "agent-transcripts", "session.jsonl")
      : host === "claude"
        ? join(f.home, ".claude", "projects", f.wt.replaceAll(/[^A-Za-z0-9]/g, "-"), "session.jsonl")
        : join(f.home, ".codex", "sessions", "2026", "10", "14", "rollout-fixture.jsonl");
    transcript(file, `${JSON.stringify({ type: "session_meta", payload: { cwd: f.wt } })}\n${JSON.stringify({ path: `${f.wt}/file.ts` })}`);
    const result = audit(f, ["-b", "trunk"], path);
    expect(result.status, result.stderr).toBe(0);
    expect(result.rows[0].LAST_CHAT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.rows[0].BUCKET).toBe("verify-recent-chat");
    rmSync(file);
  }
}));

test("finds Claude transcripts in dotted worktree paths with spaces and underscores", () => fixture((f) => {
  const wt = join(f.root, ".vetra-code", "worktrees", "feat.with_spaces");
  git(f.repo, "worktree", "add", "-q", "-b", "dotted-feature", wt);
  const project = `${f.root.replaceAll(/[^A-Za-z0-9]/g, "-")}--vetra-code-worktrees-feat-with-spaces`;
  transcript(join(f.home, ".claude", "projects", project, "session.jsonl"), JSON.stringify({ cwd: wt }));
  const path = unixTools(f);
  for (const tools of [undefined, path]) {
    const result = audit(f, ["-b", "trunk"], tools);
    expect(result.status, result.stderr).toBe(0);
    const row = result.rows.find((row) => row.WORKTREE === wt);
    expect(row?.LAST_CHAT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row?.BUCKET).toBe("verify-recent-chat");
  }
}));

test("requires usage verification when Codex transcript metadata cannot be read without jq", () => fixture((f) => {
  const file = join(f.home, ".codex", "sessions", "rollout-scoped.jsonl");
  transcript(file, `${JSON.stringify({ type: "session_meta", payload: { cwd: f.wt } })}\n${JSON.stringify({ path: `${f.wt}/file.ts` })}`);
  const result = audit(f, ["-b", "trunk"], unixTools(f, ["jq"]));
  expect(result.status, result.stderr).toBe(0);
  expect(result.stderr).toContain("jq not found");
  expect(result.rows[0]).toMatchObject({ ANCESTOR: "YES", LAST_CHAT: "-", BUCKET: "verify-usage" });
  expect(git(f.repo, "worktree", "list")).toContain(f.wt);
}));

test("reads transcript dates with both BSD and GNU command options", () => {
  for (const platform of ["bsd", "gnu"] as const) fixture((f) => {
    const slug = f.wt.slice(1).replaceAll("/", "-");
    transcript(join(f.home, ".cursor", "projects", slug, "agent-transcripts", "session.jsonl"), JSON.stringify({ cwd: f.wt }));
    const statOption = platform === "bsd" ? "-f" : "-c";
    const dateOption = platform === "bsd" ? "-r" : "-d";
    writeFileSync(join(f.bin, "stat"), `#!/usr/bin/env bash
[ "$1" = "${statOption}" ] || exit 1
printf '1780000000\n'
`);
    writeFileSync(join(f.bin, "date"), `#!/usr/bin/env bash
if [ "$1" = "+%s" ]; then printf '1780000000\n'; exit 0; fi
[ "$1" = "${dateOption}" ] || exit 1
printf '2026-05-28\n'
`);
    for (const name of ["stat", "date"]) chmodSync(join(f.bin, name), 0o755);
    const result = audit(f);
    expect(result.status, result.stderr).toBe(0);
    expect(result.rows[0]).toMatchObject({ LAST_CHAT: "2026-05-28", BUCKET: "verify-recent-chat" });
  });
});
