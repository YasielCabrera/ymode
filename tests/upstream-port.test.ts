import { expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const SCRIPT = resolve(import.meta.dirname, "../tools/port-pstack.ts");
const AUTHOR = ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "-c", "core.hooksPath=/dev/null"];
const BASE_MODE = `---
name: Poteto Mode
description: Fixture mode
disable-model-invocation: true
---

# Poteto mode

Original upstream behavior.

First retained line.
Second retained line.
Third retained line.
Fourth retained line.
Fifth retained line.
Sixth retained line.

Original local behavior.
`;
const LOCAL_MODE = BASE_MODE.replace("name: Poteto Mode", "name: ymode")
  .replace("disable-model-invocation: true\n", "")
  .replace("# Poteto mode", "# Ymode")
  .replace("Original local behavior.", "Preserved local behavior.");

function git(repo: string, ...args: string[]): string {
  const result = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout.trim();
}

function write(repo: string, path: string, text: string): void {
  const target = join(repo, path);
  mkdirSync(resolve(target, ".."), { recursive: true });
  writeFileSync(target, text);
}

function commit(repo: string): string {
  git(repo, "add", ".");
  git(repo, ...AUTHOR, "commit", "-qm", "Fixture snapshot");
  return git(repo, "rev-parse", "HEAD");
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "ymode-port-test-"));
  const upstream = join(root, "upstream");
  const local = join(root, "local");
  const output = join(root, "output");
  for (const repo of [upstream, local]) {
    mkdirSync(repo);
    git(repo, "init", "-q", "-b", "main");
  }
  write(upstream, "pstack/skills/poteto-mode/SKILL.md", BASE_MODE);
  write(upstream, "pstack/skills/unslop/SKILL.md", "Original upstream prose rules\n");
  write(upstream, "pstack/skills/deleted/SKILL.md", "Old upstream skill\n");
  write(upstream, "pstack/LICENSE", "Original license\n");
  const base = commit(upstream);
  write(local, "skills/ymode/SKILL.md", LOCAL_MODE);
  write(local, "skills/deslop/SKILL.md", "Our voice-preserving prose rules\n");
  write(local, "skills/deleted/SKILL.md", "Locally adapted skill\n");
  write(local, "skills/local-only/SKILL.md", "Local-only skill\n");
  const localHead = commit(local);
  return { root, upstream, local, output, base, localHead };
}

function port(input: ReturnType<typeof fixture>, target: string, output = input.output) {
  return spawnSync(process.execPath, [SCRIPT, "--upstream", input.upstream, "--local", input.local,
    "--output", output, "--base", input.base, "--target", target], { encoding: "utf8" });
}

it("merges an upstream change with local behavior, maps additions, and preserves source repositories", () => {
  const input = fixture();
  try {
    write(input.upstream, "pstack/skills/poteto-mode/SKILL.md", BASE_MODE.replace("Original upstream behavior.", "Updated upstream behavior."));
    write(input.upstream, "pstack/skills/unslop/SKILL.md", "Replaced upstream prose rules\n");
    write(input.upstream, "pstack/LICENSE", "Changed upstream packaging\n");
    write(input.upstream, "pstack/skills/poteto-help/SKILL.md", `---\nname: poteto-help\ndescription: Fixture help\ndisable-model-invocation: true\n---\nUse /deslop for code and /unslop for prose.\n## <Task as a verb phrase>\nhttps://github.com/cursor/plugins/tree/main/pstack/skills/unslop/SKILL.md\n`);
    const target = commit(input.upstream);
    const result = port(input, target);
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(input.output, "merged/skills/ymode/SKILL.md"), "utf8"))
      .toBe(LOCAL_MODE.replace("Original upstream behavior.", "Updated upstream behavior."));
    expect(readFileSync(join(input.output, "merged/skills/ymode-help/SKILL.md"), "utf8"))
      .toBe(`---\nname: ymode-help\ndescription: Fixture help\n---\nUse /code-cleanup for code and /deslop for prose.\n## <Task as a verb phrase>\nhttps://github.com/cursor/plugins/tree/main/pstack/skills/unslop/SKILL.md\n`);
    const report: unknown = JSON.parse(result.stdout);
    expect(report).toMatchObject({ counts: { clean: 1, new: 1 } });
    expect(existsSync(join(input.output, "merged/skills/deslop"))).toBe(false);
    expect(existsSync(join(input.output, "merged/LICENSE"))).toBe(false);
    expect(readFileSync(join(input.local, "skills/ymode/SKILL.md"), "utf8")).toBe(LOCAL_MODE);
    expect(readFileSync(join(input.local, "skills/deslop/SKILL.md"), "utf8")).toBe("Our voice-preserving prose rules\n");
    expect(readFileSync(join(input.local, "skills/local-only/SKILL.md"), "utf8")).toBe("Local-only skill\n");
    expect(git(input.local, "rev-parse", "HEAD")).toBe(input.localHead);
    expect(git(input.local, "status", "--porcelain")).toBe("");
    expect(git(input.upstream, "rev-parse", "HEAD")).toBe(target);
  } finally {
    rmSync(input.root, { recursive: true, force: true });
  }
});

it("reports colliding additions and deletions for review instead of copying them", () => {
  const input = fixture();
  try {
    write(input.local, "skills/ymode-help/SKILL.md", "Existing local help\n");
    commit(input.local);
    write(input.upstream, "pstack/skills/poteto-help/SKILL.md", "New upstream help\n");
    git(input.upstream, "rm", "pstack/skills/deleted/SKILL.md");
    const result = port(input, commit(input.upstream));
    expect(result.status, result.stderr).toBe(0);
    const report: unknown = JSON.parse(result.stdout);
    expect(report).toMatchObject({ counts: { "addition-collision": 1, "deletion-review": 1 } });
    expect(readFileSync(join(input.local, "skills/ymode-help/SKILL.md"), "utf8")).toBe("Existing local help\n");
    expect(readFileSync(join(input.local, "skills/deleted/SKILL.md"), "utf8")).toBe("Locally adapted skill\n");
    expect(existsSync(join(input.output, "merged/skills/ymode-help/SKILL.md"))).toBe(false);
  } finally {
    rmSync(input.root, { recursive: true, force: true });
  }
});

it("repeats identical inputs and rejects different inputs or output inside a source", () => {
  const input = fixture();
  try {
    write(input.upstream, "pstack/skills/poteto-mode/SKILL.md", BASE_MODE.replace("Original upstream behavior.", "Updated upstream behavior."));
    const target = commit(input.upstream);
    expect(port(input, target).status).toBe(0);
    const first = readFileSync(join(input.output, "report.json"), "utf8");
    expect(port(input, target).status).toBe(0);
    expect(readFileSync(join(input.output, "report.json"), "utf8")).toBe(first);
    const different = port(input, input.base);
    expect(different.status).toBe(1);
    expect(different.stderr).toContain("Nonempty output has different inputs");
    expect(readFileSync(join(input.output, "report.json"), "utf8")).toBe(first);
    const unsafe = port(input, target, join(input.local, "output"));
    expect(unsafe.status).toBe(1);
    expect(unsafe.stderr).toContain("Output must be outside both repositories");
    expect(existsSync(join(input.local, "output"))).toBe(false);
  } finally {
    rmSync(input.root, { recursive: true, force: true });
  }
});
