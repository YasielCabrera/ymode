import { expect, it, setDefaultTimeout } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

setDefaultTimeout(60_000);

const PACKAGE = realpathSync(resolve(import.meta.dirname, ".."));
const SCRIPT = join(PACKAGE, "skills/ymode/scripts/worktree-audit.sh");
const FIXTURE_AUTHOR = ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid"];

function git(cwd: string, ...args: string[]): string {
  const result = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  return result.stdout;
}

function audit(repo: string, home: string) {
  const result = spawnSync("bash", [SCRIPT, "-b", "trunk", repo], {
    env: { ...process.env, HOME: home, GH_TOKEN: "", GH_HOST: "invalid.example" },
    encoding: "utf8",
  });
  const [header = [], ...rows] = result.stdout.split("\n").filter((line) => line && !line.startsWith("#")).map((line) => line.split("\t"));
  return { result, rows: rows.map((row) => Object.fromEntries(header.map((key, index) => [key, row[index]]))) };
}

it("local inventory preserves spaces and holds uncommitted work", () => {
  const root = mkdtempSync(join(tmpdir(), "ymode-audit-"));
  try {
    const repo = join(root, "main project");
    mkdirSync(repo);
    git(repo, "init", "-q", "-b", "trunk");
    git(repo, ...FIXTURE_AUTHOR, "commit", "--allow-empty", "-qm", "Initial");
    const scratchWorktree = join(root, "worktree with spaces");
    git(repo, "worktree", "add", "-q", "-b", "feature", scratchWorktree);
    const untracked = join(scratchWorktree, "user notes.txt");
    writeFileSync(untracked, "Keep this");
    const wipWorktree = join(root, "wip worktree");
    git(repo, "worktree", "add", "-q", "-b", "wip", wipWorktree);
    writeFileSync(join(wipWorktree, "tracked.txt"), "v1");
    git(wipWorktree, "add", "tracked.txt");
    git(wipWorktree, ...FIXTURE_AUTHOR, "commit", "-qm", "Track");
    writeFileSync(join(wipWorktree, "tracked.txt"), "v2");

    const { result, rows } = audit(repo, join(root, "home"));
    expect(result.status, result.stderr).toBe(0);
    const byPath = new Map(rows.map((row) => [realpathSync(row.WORKTREE), row]));
    expect(byPath.has(realpathSync(repo))).toBe(false);
    const scratchRow = byPath.get(realpathSync(scratchWorktree));
    expect(scratchRow?.DIRTY).toBe("untracked:1");
    expect(scratchRow?.REMOTE).toBe("no-remote");
    expect(scratchRow?.PR).toBe("-");
    expect(scratchRow?.ANCESTOR).toBe("YES");
    expect(scratchRow?.BUCKET).toBe("hold-untracked");
    const wipRow = byPath.get(realpathSync(wipWorktree));
    expect(wipRow?.DIRTY).toBe("wip:1");
    expect(wipRow?.BUCKET).toBe("hold-wip");
    expect(readFileSync(untracked, "utf8")).toBe("Keep this");
    expect(git(repo, "rev-list", "--count", "HEAD").trim()).toBe("1");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
