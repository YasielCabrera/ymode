#!/usr/bin/env bun
// Check that Markdown links and prose paths inside a skills tree stay inside it.

import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, posix, relative, resolve } from "node:path";
import { errorMessage, isEntryPoint, isInside } from "./shared.ts";

function markdownFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (["node_modules", ".git"].includes(entry.name)) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

function markdownTargets(text: string): string[] {
  const targets: string[] = [];
  for (const [, raw] of text.matchAll(/\]\(([^)\n]*)\)/g)) targets.push(destination(raw));
  for (const [, raw] of text.matchAll(/^\s{0,3}\[(?!\^)[^\]\n]+\]:\s*(.+)$/gm)) {
    targets.push(destination(raw));
  }
  return targets.filter(Boolean);
}

function destination(raw: string): string {
  const value = raw.trim();
  if (value.startsWith("<")) {
    const close = value.indexOf(">");
    return close === -1 ? value : value.slice(1, close);
  }

  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (/\s/.test(char)) break;
    if (char === "\\" && i + 1 < value.length) {
      out += value[i + 1];
      i += 1;
    } else {
      out += char;
    }
  }
  return out;
}

// Plugin directories that sit beside skills/ and never reach a skills-only
// install. A markdown link to one is caught by validateSkillsTree; a backticked
// path in prose is not, which is how codex-tools.md came to tell the reader to
// open agents/comment-killer.md.
const UNREACHABLE_PREFIXES = ["agents/", "hooks/", "commands/", ".codex-plugin/", ".claude-plugin/"];

// Only a direct instruction to open the path is a defect. Skills legitimately
// mention these directories to explain what a runtime ships.
const READ_INSTRUCTION =
  /\b(?:read|open|load|see|consult|follow|inspect)\b(?:\s+(?:the\s+)?(?:following\s+)?(?:file|path)(?:\s+at)?)?\s*:?\s*$/i;

function prosePathProblems(text: string, label: string): string[] {
  const problems: string[] = [];
  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    const path = posix.normalize(match[1]);
    const escapes = path === ".." || path.startsWith("../");
    const unreachable = UNREACHABLE_PREFIXES.some((prefix) => path.startsWith(prefix));
    if (!escapes && !unreachable) continue;
    if (!READ_INSTRUCTION.test(text.slice(0, match.index))) continue;
    problems.push(`${label} -> ${path} (not installed with the skills tree)`);
  }
  return problems;
}

export function validateProsePaths(skillsDir: string): void {
  const root = resolve(skillsDir);
  const problems: string[] = [];
  for (const file of markdownFiles(root)) {
    problems.push(...prosePathProblems(readFileSync(file, "utf8"), relative(root, file)));
  }
  if (problems.length) {
    throw new Error(`prose names paths outside the skills tree:\n${problems.join("\n")}`);
  }
}

export function validateSkillsTree(skillsDir: string): void {
  const root = resolve(skillsDir);
  const realRoot = realpathSync(root);
  const problems: string[] = [];
  for (const file of markdownFiles(root)) {
    for (const target of markdownTargets(readFileSync(file, "utf8"))) {
      if (target.startsWith("#") || target.startsWith("//")) continue;
      const scheme = target.match(/^([a-z][a-z0-9+.-]*):/i)?.[1]?.toLowerCase();
      if (scheme && scheme !== "file") continue;

      const encodedPath = target.split(/[?#]/, 1)[0];
      if (!encodedPath) continue;
      let path: string;
      try {
        path = decodeURIComponent(encodedPath);
      } catch {
        problems.push(`${relative(root, file)} -> ${target} (invalid URI encoding)`);
        continue;
      }

      const resolved = resolve(dirname(file), path);
      if (scheme === "file" || isAbsolute(path) || !isInside(root, resolved)) {
        problems.push(`${relative(root, file)} -> ${target} (escapes skills tree)`);
      } else if (!existsSync(resolved)) {
        problems.push(`${relative(root, file)} -> ${target} (missing)`);
      } else if (!isInside(realRoot, realpathSync(resolved))) {
        problems.push(`${relative(root, file)} -> ${target} (escapes skills tree through symlink)`);
      }
    }
  }
  if (problems.length) throw new Error(`invalid local markdown links:\n${problems.join("\n")}`);
}

if (isEntryPoint(import.meta.url)) {
  const skillsDir = process.argv[2];
  if (!skillsDir) {
    console.error("usage: bun tools/validate-links.ts <skills-directory>");
    process.exitCode = 2;
  } else {
    try {
      validateSkillsTree(resolve(skillsDir));
      console.log(`ok: local markdown links stay inside ${skillsDir}`);
      validateProsePaths(resolve(skillsDir));
      console.log(`ok: no prose in ${skillsDir} points at a path outside it`);
    } catch (error) {
      console.error(`FAIL: ${errorMessage(error)}`);
      process.exitCode = 1;
    }
  }
}
