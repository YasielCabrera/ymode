#!/usr/bin/env bun
// Build a Codex plugin while preserving the original deslop instructions.
// Runs under bun or under Node.js 22.18 and newer.

import { copyFileSync, cpSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { errorMessage, expandTilde, isEntryPoint, isFile, isInside, isRecord, lstatIfExists, physicalPath } from "./shared.ts";

const SKIPPED_NAMES = new Set(["node_modules", ".git", ".DS_Store"]);

const DESLOP_ENTRY_POINT = `---
name: deslop
description: Cut AI tells from writing while preserving the writer's voice. Apply to prose written or edited through ymode.
---

# Deslop

Read the [original instructions](references/original/instructions.md) in full and follow them. This entry point adapts discovery metadata for Codex plugin validation. The original instructions and resources are preserved unchanged. Resolve their relative references from \`references/original/\`.
`;

export interface BuildOptions {
  /** The package to build from. */
  source: string;
  /** A new directory named ymode, outside the source package. */
  output: string;
  /** When set, written as `version` into the built `.codex-plugin/plugin.json`. */
  version?: string;
}

/** Copies the package to `output`, wraps the deslop skill for Codex, and returns the physical output path. */
export function build({ source, output, version }: BuildOptions): string {
  const sourcePath = realpathSync(source);
  const destination = physicalPath(expandTilde(output));
  if (lstatIfExists(destination)) throw new Error(`Output already exists: ${destination}`);
  if (isInside(sourcePath, destination)) {
    throw new Error("Build outside the source package to avoid copying output into itself");
  }
  if (basename(destination) !== "ymode") throw new Error("The plugin output directory must be named ymode");
  for (const name of ["README.md", "LICENSE"]) {
    if (!isFile(join(sourcePath, name))) throw new Error(`Package is missing ${name}`);
  }
  cpSync(sourcePath, destination, {
    recursive: true,
    dereference: true,
    preserveTimestamps: true,
    filter: (path) => path === sourcePath || !SKIPPED_NAMES.has(basename(path)),
  });
  wrapDeslop(destination);
  if (version !== undefined) stampVersion(join(destination, ".codex-plugin/plugin.json"), version);
  return destination;
}

// The Codex plugin validator rejects deslop's `disable-model-invocation` field, so
// the original skill moves unchanged under references/original/ behind a small
// entry point. A package that was already built passes through untouched.
function wrapDeslop(destination: string): void {
  const deslop = join(destination, "skills/deslop");
  const preserved = join(deslop, "references/original");
  if (isFile(join(preserved, "instructions.md"))) return;
  const parked = join(destination, "deslop-original");
  renameSync(deslop, parked);
  mkdirSync(join(deslop, "references"), { recursive: true });
  renameSync(parked, preserved);
  renameSync(join(preserved, "SKILL.md"), join(preserved, "instructions.md"));
  writeFileSync(join(deslop, "SKILL.md"), DESLOP_ENTRY_POINT);
  const displayMetadata = join(preserved, "agents/openai.yaml");
  if (isFile(displayMetadata)) {
    mkdirSync(join(deslop, "agents"));
    copyFileSync(displayMetadata, join(deslop, "agents/openai.yaml"));
  }
}

function stampVersion(manifestPath: string, version: string): void {
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (!isRecord(manifest)) throw new Error(`Not a JSON object: ${manifestPath}`);
  manifest.version = version;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

function main(argv: string[]): number {
  const usage = "usage: build-codex.ts --output <new directory named ymode> [--version <version>]";
  let output: string | undefined;
  let version: string | undefined;
  try {
    ({
      values: { output, version },
    } = parseArgs({ args: argv, options: { output: { type: "string" }, version: { type: "string" } }, strict: true }));
  } catch (error) {
    console.error(`${errorMessage(error)}\n${usage}`);
    return 2;
  }
  if (output === undefined) {
    console.error(usage);
    return 2;
  }
  try {
    console.log(build({ source: resolve(import.meta.dirname, ".."), output, version }));
    return 0;
  } catch (error) {
    console.error(`Build failed: ${errorMessage(error)}`);
    return 1;
  }
}

if (isEntryPoint(import.meta.url)) process.exitCode = main(process.argv.slice(2));
