import { afterEach, beforeEach, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "../tools/validate.ts";

const PACKAGE = realpathSync(resolve(import.meta.dirname, ".."));

let copy: string;

beforeEach(() => {
  copy = join(mkdtempSync(join(tmpdir(), "ymode-validate-")), "ymode");
  for (const entry of [".claude-plugin", ".codex-plugin", ".cursor-plugin", "assets", "skills", "upstream", "LICENSE"]) {
    cpSync(join(PACKAGE, entry), join(copy, entry), { recursive: true });
  }
});

afterEach(() => rmSync(resolve(copy, ".."), { recursive: true, force: true }));

function edit(path: string, from: string | RegExp, to: string): void {
  const file = join(copy, path);
  const before = readFileSync(file, "utf8");
  const after = before.replace(from, to);
  expect(after).not.toBe(before);
  writeFileSync(file, after);
}

it("accepts the package as it is", () => {
  expect(() => validate(copy)).not.toThrow();
});

it("rejects a marketplace sha that differs from the pin", () => {
  edit(".claude-plugin/marketplace.json", /"sha": "[0-9a-f]{40}"/, `"sha": "${"0".repeat(40)}"`);
  expect(() => validate(copy)).toThrow(/sha/);
});

it("rejects a pinned skill the UI guide does not name", () => {
  edit("upstream/emil.pin", /^skill write-swift$/m, "skill write-swift\nskill brand-new");
  expect(() => validate(copy)).toThrow(/brand-new/);
});

it("rejects a pin line it does not understand", () => {
  edit("upstream/emil.pin", /^repo /m, "branch main\nrepo ");
  expect(() => validate(copy)).toThrow(/branch main/);
});

it("rejects dependencies in plugin.json", () => {
  edit(".claude-plugin/plugin.json", /^\{/, '{\n  "dependencies": ["emil"],');
  expect(() => validate(copy)).toThrow(/dependencies/);
});
