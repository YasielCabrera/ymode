#!/usr/bin/env bun
// Validate package metadata and portable links. Needs bun for its YAML parser.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { errorMessage, field, isEntryPoint, isRecord } from "./shared.ts";
import { validateProsePaths, validateSkillsTree } from "./validate-links.ts";

const AUTHOR = "Yasiel Cabrera";
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CLIENTS = ["codex", "claude", "cursor"] as const;
type Client = (typeof CLIENTS)[number];
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function skillManifests(skills: string): string[] {
  return readdirSync(skills)
    .sort()
    .map((name) => join(skills, name, "SKILL.md"))
    .filter((path) => existsSync(path));
}

function checkSkills(skills: string, errors: string[]): string[] {
  const names: string[] = [];
  for (const path of skillManifests(skills)) {
    const match = readFileSync(path, "utf8").match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
    if (!match) {
      errors.push(`Missing YAML frontmatter: ${path}`);
      continue;
    }
    let metadata: unknown;
    try {
      metadata = Bun.YAML.parse(match[1]);
    } catch (error) {
      errors.push(`Invalid YAML in ${path}: ${errorMessage(error)}`);
      continue;
    }
    if (!isRecord(metadata)) {
      errors.push(`Frontmatter is not a mapping: ${path}`);
      continue;
    }
    const name = metadata.name;
    const directory = path.split("/").at(-2);
    if (typeof name !== "string" || !KEBAB_CASE.test(name) || name.length > 64 || name !== directory) {
      errors.push(`Invalid or mismatched skill name: ${path}`);
    }
    const description = metadata.description;
    if (typeof description !== "string" || !description.trim() || description.length > 1024) {
      errors.push(`Invalid skill description: ${path}`);
    }
    const allowed = new Set(["name", "description", "license", "metadata", "allowed-tools"]);
    // Codex's plugin validator rejects this field; tools/build-codex.ts wraps deslop for that build.
    if (name === "deslop") allowed.add("disable-model-invocation");
    const unsupported = Object.keys(metadata).filter((key) => !allowed.has(key)).sort();
    if (unsupported.length) errors.push(`Unsupported metadata keys in ${path}: ${JSON.stringify(unsupported)}`);
    if (typeof name === "string") names.push(name);
  }
  if (new Set(names).size !== names.length) errors.push("Duplicate skill names");
  return names;
}

function checkManifests(root: string, errors: string[]): Partial<Record<Client, unknown>> {
  const manifests: Partial<Record<Client, unknown>> = {};
  const versions = new Set<unknown>();
  for (const client of CLIENTS) {
    const path = join(root, `.${client}-plugin/plugin.json`);
    try {
      const manifest = readJson(path);
      manifests[client] = manifest;
      if (field(manifest, "name") !== "ymode") errors.push(`Incorrect plugin name: ${path}`);
      const version = field(manifest, "version");
      if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) errors.push(`Invalid version: ${path}`);
      versions.add(version);
    } catch (error) {
      errors.push(`Invalid manifest ${path}: ${errorMessage(error)}`);
    }
  }
  if (versions.size !== 1) errors.push("Plugin manifest versions differ");
  for (const client of CLIENTS) {
    if (client in manifests && field(manifests[client], "author", "name") !== AUTHOR) {
      errors.push(`Incorrect plugin author in ${client} manifest`);
    }
  }
  const codexInterface = field(manifests.codex, "interface");
  if (field(codexInterface, "developerName") !== AUTHOR) {
    errors.push("Codex developerName must match the plugin author");
  }
  for (const key of ["composerIcon", "logo"]) {
    if (field(codexInterface, key) !== "./assets/ymode-logo.png") {
      errors.push(`Codex interface.${key} must reference ./assets/ymode-logo.png`);
    }
  }
  if (field(manifests.cursor, "logo") !== "assets/ymode-logo.png") {
    errors.push("Cursor logo must reference assets/ymode-logo.png");
  }
  return manifests;
}

function checkLogo(root: string, errors: string[]): void {
  const logo = join(root, "assets/ymode-logo.png");
  let data: Buffer;
  try {
    data = readFileSync(logo);
  } catch (error) {
    errors.push(`Missing plugin logo ${logo}: ${errorMessage(error)}`);
    return;
  }
  if (data.length < 24 || !data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    errors.push(`Plugin logo is not a valid PNG: ${logo}`);
    return;
  }
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  if (width !== height || width < 512) {
    errors.push(`Plugin logo must be a square PNG at least 512px wide: ${logo}`);
  }
}

interface EmilPin {
  repo: string;
  sha: string;
  skills: string[];
}

/** Reads upstream/emil.pin, the one place install.sh and the marketplace take Emil's skills from. */
function readEmilPin(path: string, errors: string[]): EmilPin | undefined {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    errors.push(`Missing pin file ${path}: ${errorMessage(error)}`);
    return undefined;
  }
  const values = (key: string) => [...text.matchAll(new RegExp(`^${key} (\\S+)\\s*$`, "gm"))].map((match) => match[1]);
  const [repo, ...extraRepos] = values("repo");
  const [sha, ...extraShas] = values("sha");
  const skills = values("skill");
  if (!repo || extraRepos.length || !/^[\w.-]+\/[\w.-]+$/.test(repo)) errors.push(`${path} needs one repo line, owner/name`);
  if (!sha || extraShas.length || !/^[0-9a-f]{40}$/.test(sha)) errors.push(`${path} needs one sha line, a full 40-character commit`);
  if (!skills.length) errors.push(`${path} lists no skill lines`);
  for (const name of skills) if (!KEBAB_CASE.test(name)) errors.push(`${path} has a skill name that is not kebab-case: ${name}`);
  if (new Set(skills).size !== skills.length) errors.push(`${path} lists a skill twice`);
  for (const line of text.split("\n")) {
    if (line.trim() && !line.startsWith("#") && !/^(repo|sha|skill) \S+\s*$/.test(line)) errors.push(`${path} has an unknown line: ${line}`);
  }
  return repo && sha ? { repo, sha, skills } : undefined;
}

function checkMarketplace(root: string, claudeManifest: unknown, pin: EmilPin | undefined, errors: string[]): void {
  const path = join(root, ".claude-plugin/marketplace.json");
  let marketplace: unknown;
  try {
    marketplace = readJson(path);
  } catch (error) {
    errors.push(`Invalid marketplace manifest ${path}: ${errorMessage(error)}`);
    return;
  }
  if (!KEBAB_CASE.test(String(field(marketplace, "name") ?? ""))) {
    errors.push(`Marketplace name must be kebab-case: ${path}`);
  }
  if (field(marketplace, "owner", "name") !== AUTHOR) {
    errors.push(`Marketplace owner must match the plugin author: ${path}`);
  }
  const entries = field(marketplace, "plugins");
  const [entry, emil] = Array.isArray(entries) && entries.length === 2 ? entries : [];
  const source = field(entry, "source");
  if (entry === undefined || field(entry, "name") !== "ymode" || (source !== "./" && source !== ".")) {
    errors.push(`Marketplace must list the ymode plugin at ./ first, then emil: ${path}`);
  } else {
    if (field(entry, "description") !== field(claudeManifest, "description")) {
      errors.push(`Marketplace plugin description must match .claude-plugin/plugin.json: ${path}`);
    }
    const dependencies = field(entry, "dependencies");
    if (!Array.isArray(dependencies) || dependencies.length !== 1 || dependencies[0] !== "emil") {
      errors.push(`The ymode marketplace entry must depend on exactly ["emil"]: ${path}`);
    }
  }
  if (field(claudeManifest, "dependencies") !== undefined) {
    errors.push("Declare dependencies in the marketplace entry, not .claude-plugin/plugin.json, so claude --plugin-dir keeps working");
  }
  const emilSource = field(emil, "source");
  if (
    field(emil, "name") !== "emil" ||
    field(emilSource, "source") !== "github" ||
    field(emilSource, "repo") !== pin?.repo ||
    field(emilSource, "sha") !== pin?.sha
  ) {
    errors.push(`The emil marketplace entry must be a github source with the repo and sha in upstream/emil.pin: ${path}`);
  }
}

/** Every pinned Emil skill has a row in the UI guide that ymode routes from. */
function checkUiGuide(skills: string, pin: EmilPin | undefined, errors: string[]): void {
  const path = join(skills, "ymode/references/ui.md");
  let guide: string;
  try {
    guide = readFileSync(path, "utf8");
  } catch (error) {
    errors.push(`Missing UI guide ${path}: ${errorMessage(error)}`);
    return;
  }
  for (const name of pin?.skills ?? []) {
    if (!guide.includes(`\`${name}\``)) errors.push(`${path} does not mention Emil's \`${name}\``);
  }
}

export function validate(root: string): void {
  const errors: string[] = [];
  const skills = join(root, "skills");
  const names = checkSkills(skills, errors);
  const manifests = checkManifests(root, errors);
  checkLogo(root, errors);
  const pin = readEmilPin(join(root, "upstream/emil.pin"), errors);
  for (const name of pin?.skills ?? []) {
    if (names.includes(name)) errors.push(`Emil's \`${name}\` has the same name as a ymode skill`);
  }
  checkMarketplace(root, manifests.claude, pin, errors);
  checkUiGuide(skills, pin, errors);
  if (errors.length) throw new Error(errors.join("\n"));
  validateSkillsTree(skills);
  console.log(`ok: local markdown links stay inside ${skills}`);
  validateProsePaths(skills);
  console.log(`ok: no prose in ${skills} points at a path outside it`);
  console.log(
    `Validated ${names.length} skill manifests, three client manifests, the Claude marketplace manifest, and the pin for ${pin?.skills.length ?? 0} of Emil's skills`,
  );
}

if (isEntryPoint(import.meta.url)) {
  try {
    validate(resolve(import.meta.dirname, ".."));
  } catch (error) {
    console.error(`Validation failed: ${errorMessage(error)}`);
    process.exitCode = 1;
  }
}
