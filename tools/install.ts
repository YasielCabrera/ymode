#!/usr/bin/env bun
// Link the complete skill tree into a selected client's discovery directory.
// Runs under bun or under Node.js 22.18 and newer.

import { mkdirSync, readdirSync, realpathSync, symlinkSync, unlinkSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { errorMessage, expandTilde, isEntryPoint, isFile, isInside, lstatIfExists, physicalPath } from "./shared.ts";

export const CLIENT_DIRS = {
  cursor: ".cursor/skills",
  claude: ".claude/skills",
  codex: ".agents/skills",
} as const;

export type Harness = keyof typeof CLIENT_DIRS;

export function isHarness(value: string): value is Harness {
  return Object.hasOwn(CLIENT_DIRS, value);
}

export interface InstallOptions {
  /** The skills tree to link from. */
  source: string;
  /** Skills directories to link into; `~` expands. */
  destinations: string[];
  /** Create the links. Without it, only check and report. */
  apply?: boolean;
}

export interface InstallReport {
  mode: "apply" | "dry-run";
  source: string;
  skills: number;
  targets: string[];
  linksToCreate: number;
  linksCreated: number;
  existingLinks: number;
}

function linkResolvesTo(link: string, directory: string): boolean {
  if (!lstatIfExists(link)?.isSymbolicLink()) return false;
  try {
    return realpathSync(link) === realpathSync(directory);
  } catch {
    return false;
  }
}

/**
 * Checks every destination before writing anything: links that already point at
 * the skill count as installed, anything else in the way is a conflict that stops
 * the whole install. A failure while linking removes the links created so far.
 */
export function install({ source, destinations, apply = false }: InstallOptions): InstallReport {
  const sourcePath = realpathSync(source);
  const skills = readdirSync(sourcePath)
    .sort()
    .filter((name) => isFile(join(sourcePath, name, "SKILL.md")));
  if (skills.length === 0) throw new Error(`No skills found in ${sourcePath}`);
  const targets = [...new Set(destinations.map((destination) => physicalPath(expandTilde(destination))))];
  const pending: { skill: string; target: string }[] = [];
  let existing = 0;
  for (const destination of targets) {
    if (isInside(sourcePath, destination)) {
      throw new Error(`Install destination is inside the source skill tree: ${destination}`);
    }
    for (const name of skills) {
      const skill = join(sourcePath, name);
      const target = join(destination, name);
      if (linkResolvesTo(target, skill)) existing += 1;
      else if (lstatIfExists(target)) throw new Error(`Existing skill would be replaced: ${target}`);
      else pending.push({ skill, target });
    }
  }
  const created: string[] = [];
  if (apply) {
    try {
      for (const { skill, target } of pending) {
        mkdirSync(dirname(target), { recursive: true });
        symlinkSync(relative(dirname(target), skill), target, "dir");
        created.push(target);
      }
    } catch (error) {
      for (const target of created.reverse()) unlinkSync(target);
      throw error;
    }
  }
  return {
    mode: apply ? "apply" : "dry-run",
    source: sourcePath,
    skills: skills.length,
    targets,
    linksToCreate: pending.length,
    linksCreated: created.length,
    existingLinks: existing,
  };
}

const USAGE = `usage: install.ts (--project DIR --harness NAME... | --skills-dir DIR) [--apply]

  --project DIR      Project root for the selected clients
  --harness NAME...  Clients to install for: ${Object.keys(CLIENT_DIRS).join(", ")} (space or comma separated)
  --skills-dir DIR   Explicit skills directory for another client or user scope
  --apply            Create links; otherwise only check and report`;

type CliTarget =
  | { kind: "project"; project: string; harnesses: [Harness, ...Harness[]] }
  | { kind: "skills-dir"; skillsDir: string };

class UsageError extends Error {}

function parseArguments(argv: string[]): { target: CliTarget; apply: boolean } {
  let project: string | undefined;
  let skillsDir: string | undefined;
  let apply = false;
  const harnesses: Harness[] = [];
  const args = [...argv];
  const takeValue = (flag: string): string => {
    const value = args.shift();
    if (value === undefined) throw new UsageError(`${flag} needs a value`);
    return value;
  };
  for (let arg = args.shift(); arg !== undefined; arg = args.shift()) {
    const [flag, inlineValue] = arg.startsWith("--") && arg.includes("=") ? arg.split(/=(.*)/s, 2) : [arg, undefined];
    switch (flag) {
      case "--project":
        project = inlineValue ?? takeValue(flag);
        break;
      case "--skills-dir":
        skillsDir = inlineValue ?? takeValue(flag);
        break;
      case "--apply":
        apply = true;
        break;
      case "--harness": {
        const names = [inlineValue ?? takeValue(flag)];
        while (args.length && !args[0].startsWith("-")) names.push(takeValue(flag));
        for (const name of names.flatMap((value) => value.split(",")).filter(Boolean)) {
          if (!isHarness(name)) throw new UsageError(`Unknown harness '${name}'`);
          if (!harnesses.includes(name)) harnesses.push(name);
        }
        break;
      }
      case "-h":
      case "--help":
        console.log(USAGE);
        process.exit(0);
      default:
        throw new UsageError(`Unknown argument: ${arg}`);
    }
  }
  if (skillsDir !== undefined) {
    if (project !== undefined || harnesses.length) {
      throw new UsageError("Use --skills-dir alone, or use --project with --harness");
    }
    return { target: { kind: "skills-dir", skillsDir }, apply };
  }
  const [first, ...rest] = harnesses;
  if (project === undefined || first === undefined) {
    throw new UsageError("Specify --project and --harness, or an explicit --skills-dir");
  }
  return { target: { kind: "project", project, harnesses: [first, ...rest] }, apply };
}

function destinationsFor(target: CliTarget): string[] {
  switch (target.kind) {
    case "skills-dir":
      return [target.skillsDir];
    case "project":
      return target.harnesses.map((name) => join(target.project, CLIENT_DIRS[name]));
  }
}

function main(argv: string[]): number {
  let target: CliTarget;
  let apply: boolean;
  try {
    ({ target, apply } = parseArguments(argv));
  } catch (error) {
    console.error(`${errorMessage(error)}\n${USAGE}`);
    return 2;
  }
  try {
    const report = install({ source: resolve(import.meta.dirname, "../skills"), destinations: destinationsFor(target), apply });
    console.log(JSON.stringify(report, null, 2));
    return 0;
  } catch (error) {
    console.error(`Install failed: ${errorMessage(error)}`);
    return 1;
  }
}

if (isEntryPoint(import.meta.url)) process.exitCode = main(process.argv.slice(2));
