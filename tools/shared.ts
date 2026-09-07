// Helpers shared by the package tools. Written in the erasable TypeScript subset
// so the scripts run under bun and under Node.js type stripping alike.

import { lstatSync, realpathSync, statSync, type Stats } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** True when `path` equals `root` or lies below it. Compare physical paths with physical paths. */
export function isInside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

/** `~` and `~/...` expand to the home directory, as a shell would. */
export function expandTilde(path: string): string {
  if (path === "~") return homedir();
  if (path.startsWith("~/")) return join(homedir(), path.slice(2));
  return path;
}

/** The entry's own status (a symlink is reported as a symlink), or undefined when nothing is there. */
export function lstatIfExists(path: string): Stats | undefined {
  try {
    return lstatSync(path);
  } catch {
    return undefined;
  }
}

export function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Physical path of a directory that may not exist yet: symlinks in the existing
 * ancestors are resolved and the missing tail is appended as given. Throws when
 * something that is not a directory sits where a parent should be.
 */
export function physicalPath(path: string): string {
  let existing = resolve(path);
  const missing: string[] = [];
  while (!isDirectory(existing)) {
    if (lstatIfExists(existing)) throw new Error(`Not a directory: ${existing}`);
    missing.unshift(basename(existing));
    existing = dirname(existing);
  }
  return join(realpathSync(existing), ...missing);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads a nested field from parsed JSON or YAML; undefined when any step is not an object. */
export function field(value: unknown, ...keys: string[]): unknown {
  let current = value;
  for (const key of keys) {
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return current;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** True when the module at `moduleUrl` is the script the runtime was started with, so its CLI should run. */
export function isEntryPoint(moduleUrl: string): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(moduleUrl));
  } catch {
    return false;
  }
}
