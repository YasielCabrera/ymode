// Records the fixture web app and CLI for real. Slow (about two minutes); run with PROOF_E2E=1.
import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const here = join(import.meta.dirname, "..");
const run = process.env.PROOF_E2E === "1" ? test : test.skip;
const probe = (file: string) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }));

run("web proof records every camera case with a passing check", () => {
  const out = mkdtempSync(join(tmpdir(), "proof-web-"));
  const summary = JSON.parse(execFileSync("node", [join(here, "test/fixtures/web-scenes.ts"), out], { encoding: "utf8" }));
  expect(summary.chapters).toHaveLength(3);
  expect(summary.ok).toBe(true);
  expect(probe(summary.video)).toBeGreaterThan(20);
  // No title card unless asked: the video opens on the first case.
  expect(existsSync(join(out, "title.png"))).toBe(false);
  expect(summary.chapters[0].start).toBeLessThan(1.5);
}, 240_000);

run("cli proof replays real output and finds every highlight", () => {
  const out = mkdtempSync(join(tmpdir(), "proof-cli-"));
  const summary = JSON.parse(execFileSync("node", [join(here, "proof-cli.ts"), "cli", join(here, "test/fixtures/cli-scenes.json"), "--out", out], { encoding: "utf8" }));
  expect(summary.highlightsNotFound).toEqual([]);
  expect(summary.chapters).toHaveLength(3);
  expect(summary.ok).toBe(true);
  // The scenes ask for a title card, so the first case starts after it.
  expect(existsSync(join(out, "title.png"))).toBe(true);
  expect(summary.chapters[0].start).toBeGreaterThan(2.5);
}, 240_000);
