// Prepare a mapped three-way pstack port outside both source repositories.

import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { parseArgs } from "node:util";
import { errorMessage, isEntryPoint, isInside, physicalPath } from "./shared.ts";

const PREFIXES = ["pstack/skills/", "pstack/agents/"];
const PATH_MAP: [string, string][] = [
  ["skills/poteto-mode/", "skills/ymode/"],
  ["skills/setup-pstack/", "skills/setup-ymode/"],
  ["skills/poteto-help/", "skills/ymode-help/"],
  ["agents/poteto-agent.md", "agents/yagent.md"],
  ["agents/comment-sicko.md", "agents/comment-killer.md"],
];
const TERM_MAP: [string, string][] = [
  ["~/.cursor/rules/pstack-models.mdc", ".ymode/preferences.md"],
  ["setup-pstack", "setup-ymode"],
  ["poteto-agent", "yagent"],
  ["comment-sicko", "comment-killer"],
  ["poteto-help", "ymode-help"],
  ["poteto-mode", "ymode"],
  ["Poteto Mode", "Ymode"],
  ["Poteto mode", "Ymode"],
  ["Poteto subagent", "Ymode subagent"],
  ["poteto's", "Yasiel's"],
  ["unslopped", "deslopped"],
  ["unslop", "deslop"],
  ["@pstack/poteto-tools", "@ymode/ymode-tools"],
];
const DROPPED_FRONTMATTER = /^(?:mode|icon|color|reminder|disable-model-invocation|is_background):.*\n?/gm;

type Blob = { mode: string; oid: string };
type Result = "clean" | "conflict" | "new" | "addition-collision" | "missing-local" | "deletion-review";
type Row = { upstream: string; local: string; result: Result | ""; conflicts: number };

function git(repo: string, ...args: string[]): Buffer {
  const result = spawnSync("git", ["-C", repo, ...args], { maxBuffer: 1 << 30 });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr.toString()}`);
  return result.stdout;
}

function tree(repo: string, revision: string, prefix = "."): Map<string, Blob> {
  const entries = new Map<string, Blob>();
  for (const entry of git(repo, "ls-tree", "-rz", revision, "--", prefix).toString().split("\0")) {
    if (!entry) continue;
    const tab = entry.indexOf("\t");
    const [mode, kind, oid] = entry.slice(0, tab).split(" ");
    if (kind === "blob" && mode && oid) entries.set(entry.slice(tab + 1), { mode, oid });
  }
  return entries;
}

export function mapPath(path: string): string {
  let mapped = path.startsWith("pstack/") ? path.slice("pstack/".length) : path;
  for (const [source, target] of PATH_MAP) mapped = mapped.replaceAll(source, target);
  return mapped;
}

export function normalize(data: Buffer, path: string): Buffer {
  const urls: string[] = [];
  let text = data.toString().replace(/https?:\/\/[^\s<>"'`()]+/g, (url) => {
    urls.push(url);
    return `YM_UPSTREAM_URL_${urls.length - 1}_END`;
  });
  text = text
    .replaceAll("`deslop` skill from the `cursor-team-kit` plugin", "`code-cleanup` skill")
    .replaceAll("`/deslop` from `cursor-team-kit`", "`/code-cleanup`")
    .replaceAll("cursor-team-kit:deslop", "code-cleanup")
    .replaceAll("/deslop", "/code-cleanup");
  for (const [source, target] of TERM_MAP) text = text.replaceAll(source, target);
  if (path.endsWith(".md")) {
    text = text.replace(/\bTask\b(?! as a verb phrase)/g, "agent tool").replace(/\bAskQuestion\b/g, "question tool");
    if (text.startsWith("---\n")) {
      const ending = text.indexOf("\n---", 4);
      if (ending < 0) throw new Error(`Unterminated frontmatter in ${path}`);
      let metadata = text.slice(4, ending).replace(DROPPED_FRONTMATTER, "");
      if (path.endsWith("/SKILL.md")) {
        metadata = metadata.replace(/^name:.*$/m, `name: ${posix.basename(posix.dirname(mapPath(path)))}`);
      }
      text = `---\n${metadata.replace(/\n+$/, "")}${text.slice(ending)}`;
    }
  }
  urls.forEach((url, i) => {
    text = text.replaceAll(`YM_UPSTREAM_URL_${i}_END`, url);
  });
  return Buffer.from(text);
}

function write(root: string, path: string, data: Buffer, mode = "100644"): string {
  const destination = join(root, path);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, data);
  chmodSync(destination, parseInt(mode, 8) & 0o777);
  return destination;
}

function mergeFile(mapped: string, labels: [string, string], current: string, base: string, incoming: string): Buffer {
  const merge = spawnSync("git", ["merge-file", "-p", "--diff3", "-L", mapped, "-L", labels[0], "-L", labels[1], current, base, incoming], { maxBuffer: 1 << 30 });
  if (merge.status === null || merge.status > 127) throw new Error(merge.stderr.toString());
  return merge.stdout;
}

export function prepare(upstreamDir: string, localDir: string, outputDir: string, base: string, target: string, localRef: string) {
  const upstream = physicalPath(upstreamDir);
  const local = physicalPath(localDir);
  const output = physicalPath(outputDir);
  if (isInside(upstream, output) || isInside(local, output)) throw new Error("Output must be outside both repositories");
  const revisions = {
    base: git(upstream, "rev-parse", `${base}^{commit}`).toString().trim(),
    target: git(upstream, "rev-parse", `${target}^{commit}`).toString().trim(),
    local: git(local, "rev-parse", `${localRef}^{commit}`).toString().trim(),
  };
  const inputs = JSON.stringify({ upstream, local, revisions }, null, 2) + "\n";
  const record = join(output, "inputs.json");
  if (existsSync(output) && readdirSync(output).length > 0) {
    if (!existsSync(record) || readFileSync(record, "utf8") !== inputs) {
      throw new Error("Nonempty output has different inputs; choose a new directory");
    }
  }
  mkdirSync(output, { recursive: true });
  writeFileSync(record, inputs);
  const old = tree(upstream, revisions.base, "pstack");
  const next = tree(upstream, revisions.target, "pstack");
  const current = tree(local, revisions.local);
  const rows: Row[] = [];
  for (const path of [...new Set([...old.keys(), ...next.keys()])].sort()) {
    const before = old.get(path);
    const after = next.get(path);
    if (!PREFIXES.some((prefix) => path.startsWith(prefix)) || path.startsWith("pstack/skills/unslop/")) continue;
    if (before?.oid === after?.oid && before?.mode === after?.mode) continue;
    const mapped = mapPath(path);
    const row: Row = { upstream: path, local: mapped, result: "", conflicts: 0 };
    const mine = current.get(mapped);
    if (!after) {
      row.result = "deletion-review";
    } else {
      const incomingData = normalize(git(upstream, "cat-file", "blob", after.oid), path);
      const incoming = write(join(output, "incoming"), mapped, incomingData, after.mode);
      if (!before) {
        row.result = mine ? "addition-collision" : "new";
        if (!mine) write(join(output, "merged"), mapped, incomingData, after.mode);
      } else if (!mine) {
        row.result = "missing-local";
      } else {
        const baseFile = write(join(output, "base"), mapped, normalize(git(upstream, "cat-file", "blob", before.oid), path), before.mode);
        const localFile = write(join(output, "current"), mapped, git(local, "cat-file", "blob", mine.oid), mine.mode);
        const merged = mergeFile(mapped, [revisions.base, revisions.target], localFile, baseFile, incoming);
        write(join(output, "merged"), mapped, merged, mine.mode);
        row.conflicts = (merged.toString().match(/^<<<<<<< /gm) ?? []).length;
        row.result = row.conflicts ? "conflict" : "clean";
      }
    }
    rows.push(row);
  }
  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.result] = (counts[row.result] ?? 0) + 1;
  const report = { revisions, counts, files: rows };
  writeFileSync(join(output, "report.json"), JSON.stringify(report, null, 2) + "\n");
  return { report, output };
}

if (isEntryPoint(import.meta.url)) {
  try {
    const { values } = parseArgs({
      options: {
        upstream: { type: "string" },
        local: { type: "string" },
        output: { type: "string" },
        base: { type: "string" },
        target: { type: "string" },
        "local-ref": { type: "string", default: "HEAD" },
      },
    });
    const { upstream, local, output, base, target } = values;
    if (!upstream || !local || !output || !base || !target) {
      console.error("usage: port-pstack.ts --upstream DIR --local DIR --output DIR --base REV --target REV [--local-ref REV]");
      process.exit(2);
    }
    const result = prepare(upstream, local, output, base, target, values["local-ref"] ?? "HEAD");
    console.log(JSON.stringify({ revisions: result.report.revisions, counts: result.report.counts, output: result.output }));
  } catch (error) {
    console.error(errorMessage(error));
    process.exit(1);
  }
}
