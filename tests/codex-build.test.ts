import { afterEach, beforeEach, expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { build } from "../tools/build-codex.ts";
import { field } from "../tools/shared.ts";

const PACKAGE = realpathSync(resolve(import.meta.dirname, ".."));

let scratch: string;
let output: string;

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "ymode-build-"));
  output = join(scratch, "ymode");
});

afterEach(() => rmSync(scratch, { recursive: true, force: true }));

function filesUnder(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" }).filter((path) => statSync(join(directory, path)).isFile());
}

function entriesNamed(directory: string, name: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" }).filter((path) => basename(path) === name);
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

it("preserves the source and every original deslop byte", () => {
  const source = join(PACKAGE, "skills/deslop");
  const before = new Map(filesUnder(source).map((path) => [path, readFileSync(join(source, path))]));
  const originalBytes = (name: string) => {
    const data = before.get(name);
    if (!data) throw new Error(`${name} is not part of the deslop skill`);
    return data;
  };
  build({ source: PACKAGE, output });
  for (const name of ["LICENSE", "README.md", "assets/ymode-logo.png"]) {
    expect(readFileSync(join(output, name))).toEqual(readFileSync(join(PACKAGE, name)));
  }
  expect(readdirSync(join(output, "skills"), { recursive: true, encoding: "utf8" }).filter((path) => basename(path).startsWith("LICENSE"))).toEqual([]);
  const original = join(output, "skills/deslop/references/original");
  for (const [name, data] of before) {
    const target = name === "SKILL.md" ? "instructions.md" : name;
    expect(readFileSync(join(original, target))).toEqual(data);
    expect(readFileSync(join(source, name))).toEqual(data);
  }
  expect(existsSync(join(original, "SKILL.md"))).toBe(false);
  expect(statSync(join(output, "skills/deslop/SKILL.md")).isFile()).toBe(true);
  expect(readFileSync(join(original, "references/catalog.md"))).toEqual(originalBytes("references/catalog.md"));

  writeFileSync(join(output, ".DS_Store"), "\0");
  writeFileSync(join(output, "skills/.DS_Store"), "\0");
  const second = join(scratch, "rebuild/ymode");
  build({ source: output, output: second });
  expect(entriesNamed(second, ".DS_Store")).toEqual([]);
  expect(readFileSync(join(second, "LICENSE"))).toEqual(readFileSync(join(output, "LICENSE")));
  expect(readFileSync(join(second, "README.md"))).toEqual(readFileSync(join(output, "README.md")));
  expect(readFileSync(join(second, "skills/deslop/SKILL.md"))).toEqual(readFileSync(join(output, "skills/deslop/SKILL.md")));
  expect(readFileSync(join(second, "skills/deslop/references/original/instructions.md"))).toEqual(originalBytes("SKILL.md"));
});

it("stamps the requested version into the built manifest only", () => {
  const manifest = ".codex-plugin/plugin.json";
  const sourceManifest = readFileSync(join(PACKAGE, manifest), "utf8");
  build({ source: PACKAGE, output, version: "0.0.0+codex.local-test" });
  const built = readJson(join(output, manifest));
  expect(field(built, "version")).toBe("0.0.0+codex.local-test");
  expect(field(built, "name")).toBe(field(readJson(join(PACKAGE, manifest)), "name"));
  expect(readFileSync(join(output, manifest), "utf8")).toEndWith("}\n");
  expect(readFileSync(join(PACKAGE, manifest), "utf8")).toBe(sourceManifest);
});

it("refuses to overwrite and to nest inside the source", () => {
  mkdirSync(output);
  const sentinel = join(output, "user-file");
  writeFileSync(sentinel, "Preserve me");
  expect(() => build({ source: PACKAGE, output })).toThrow("Output already exists");
  expect(readFileSync(sentinel, "utf8")).toBe("Preserve me");
  expect(() => build({ source: PACKAGE, output: join(PACKAGE, "build/ymode") })).toThrow("outside the source package");
  expect(existsSync(join(PACKAGE, "build"))).toBe(false);
});
