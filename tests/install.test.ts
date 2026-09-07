import { afterEach, beforeEach, expect, it } from "bun:test";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { CLIENT_DIRS, install } from "../tools/install.ts";

const PACKAGE = realpathSync(resolve(import.meta.dirname, ".."));
const SOURCE = join(PACKAGE, "skills");

let scratch: string;
let project: string;
let targets: string[];

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "ymode-install-"));
  project = join(scratch, "project with spaces");
  targets = Object.values(CLIENT_DIRS).map((directory) => join(project, directory));
});

afterEach(() => rmSync(scratch, { recursive: true, force: true }));

function filesUnder(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" }).filter(
    (path) => !path.split(sep).includes("node_modules") && statSync(join(directory, path)).isFile(),
  );
}

it("dry run creates nothing", () => {
  const result = install({ source: SOURCE, destinations: targets });
  expect(result.linksToCreate).toBeGreaterThan(0);
  expect(result.linksCreated).toBe(0);
  expect(existsSync(project)).toBe(false);
});

it("complete install resolves references and repeats without changes", () => {
  const result = install({ source: SOURCE, destinations: targets, apply: true });
  expect(result.linksCreated).toBe(result.skills * 3);
  for (const target of targets) {
    for (const name of readdirSync(SOURCE)) {
      const source = join(SOURCE, name);
      if (!existsSync(join(source, "SKILL.md"))) continue;
      const installed = join(target, name);
      expect(lstatSync(installed).isSymbolicLink()).toBe(true);
      for (const file of filesUnder(source)) {
        expect(readFileSync(join(installed, file))).toEqual(readFileSync(join(source, file)));
      }
    }
    const policy = join(target, "ymode/references/execution-policy.md");
    const deslop = `${dirname(policy)}/../../deslop/SKILL.md`;
    expect(readFileSync(deslop)).toEqual(readFileSync(join(SOURCE, "deslop/SKILL.md")));
  }
  const again = install({ source: SOURCE, destinations: targets, apply: true });
  expect(again.linksCreated).toBe(0);
  expect(again.existingLinks).toBe(result.linksCreated);
});

it("conflict in the last destination prevents all writes", () => {
  const conflict = join(targets[targets.length - 1], "deslop");
  mkdirSync(conflict, { recursive: true });
  const sentinel = join(conflict, "SKILL.md");
  writeFileSync(sentinel, "User's existing skill\n");
  expect(() => install({ source: SOURCE, destinations: targets, apply: true })).toThrow("would be replaced");
  expect(readFileSync(sentinel, "utf8")).toBe("User's existing skill\n");
  expect(existsSync(targets[0])).toBe(false);
  expect(existsSync(join(targets[targets.length - 1], "ymode"))).toBe(false);
});

it("broken link is preserved as a conflict", () => {
  mkdirSync(targets[0], { recursive: true });
  const target = join(targets[0], "ymode");
  symlinkSync("missing-user-skill", target);
  expect(() => install({ source: SOURCE, destinations: targets, apply: true })).toThrow("would be replaced");
  expect(readlinkSync(target)).toBe("missing-user-skill");
});

it("source nesting and non-directory parent are rejected", () => {
  expect(() => install({ source: SOURCE, destinations: [join(SOURCE, "nested")], apply: true })).toThrow(
    "inside the source",
  );
  mkdirSync(project);
  const blocked = join(project, ".cursor");
  writeFileSync(blocked, "User file");
  expect(() => install({ source: SOURCE, destinations: [join(blocked, "skills")], apply: true })).toThrow(
    /not a directory/i,
  );
  expect(readFileSync(blocked, "utf8")).toBe("User file");
});
