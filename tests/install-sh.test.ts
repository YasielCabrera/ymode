// Exercise install.sh against fake claude and codex commands in an isolated home.

import { afterEach, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { spawnSync } from "node:child_process";
import {
  accessSync,
  appendFileSync,
  chmodSync,
  constants,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative, resolve } from "node:path";
import { CLIENT_DIRS, install } from "../tools/install.ts";
import { field } from "../tools/shared.ts";

setDefaultTimeout(180_000);

const PACKAGE = realpathSync(resolve(import.meta.dirname, ".."));
const SCRIPT = join(PACKAGE, "install.sh");
const SKILLS = readdirSync(join(PACKAGE, "skills"))
  .filter((name) => existsSync(join(PACKAGE, "skills", name, "SKILL.md")))
  .sort();
const VERSION = manifestVersion(join(PACKAGE, ".codex-plugin/plugin.json"));
// The Codex build runs under the bun that runs these tests, reached through a wrapper
// script: nothing written into the fake bin may be a link to a real interpreter.
const BUN = process.execPath;
const SHELLCHECK = Bun.which("shellcheck");
const READ_ONLY = new Set(["--version", "plugin marketplace list", "plugin list --json"]);

const CLAUDE_SHIM = String.raw`#!/usr/bin/env bash
S="$FAKE_STATE"; printf '%s\n' "$*" >> "$S/claude.log"
case "$*" in
  --version) echo "9.9.9 (Claude Code)";;
  "plugin marketplace list")
    if [ -f "$S/claude-marketplace" ]; then
      printf 'Configured marketplaces:\n\n  \342\235\257 ymode\n    Source: Directory (%s)\n\n' "$(cat "$S/claude-marketplace")"
    else
      echo "No marketplaces configured"
    fi;;
  "plugin list --json")
    if [ -f "$S/claude-plugin" ]; then
      printf '[\n  {\n    "id": "ymode@ymode",\n    "version": "0.1.2",\n    "scope": "user",\n    "installPath": "%s"\n  }\n]\n' "$S/claude-cache"
    else
      echo "[]"
    fi;;
  "plugin marketplace add "*) shift 3; printf '%s' "$1" > "$S/claude-marketplace"; echo "Successfully added marketplace: ymode";;
  "plugin marketplace update ymode") echo "Successfully updated marketplace: ymode";;
  "plugin marketplace remove ymode") rm -f "$S/claude-marketplace"; echo "Successfully removed marketplace: ymode";;
  "plugin install ymode@ymode") : > "$S/claude-plugin"; echo "Successfully installed plugin: ymode@ymode";;
  "plugin update ymode@ymode") echo "ymode is already at the latest version (0.1.2).";;
  "plugin uninstall ymode@ymode") rm -f "$S/claude-plugin"; echo "Successfully uninstalled plugin: ymode";;
  *) echo "fake claude: unexpected arguments: $*" >&2; exit 9;;
esac
`;

const CODEX_SHIM = String.raw`#!/usr/bin/env bash
S="$FAKE_STATE"; printf '%s\n' "$*" >> "$S/codex.log"
case "$*" in
  --version) echo "codex-cli 9.9.9";;
  "plugin marketplace list")
    printf 'MARKETPLACE             ROOT\nopenai-bundled          /x/bundled\n'
    if [ -f "$S/codex-marketplace" ]; then printf 'ymode                  %s\n' "$(cat "$S/codex-marketplace")"; fi;;
  "plugin marketplace add "*) shift 3; (cd "$1" && pwd -P) > "$S/codex-marketplace"; echo "Added marketplace ymode";;
  "plugin marketplace remove ymode") rm -f "$S/codex-marketplace"; echo "Removed marketplace ymode.";;
  "plugin add ymode@ymode --json") : > "$S/codex-plugin"; echo '{"pluginId": "ymode@ymode"}';;
  "plugin remove ymode@ymode --json") rm -f "$S/codex-plugin"; echo '{"pluginId": "ymode@ymode"}';;
  *) echo "fake codex: unexpected arguments: $*" >&2; exit 9;;
esac
`;

const BROKEN_SHIM = "#!/bin/sh\nexit 1\n";

function manifestVersion(path: string): string {
  const version = field(JSON.parse(readFileSync(path, "utf8")), "version");
  if (typeof version !== "string") throw new Error(`No version in ${path}`);
  return version;
}

/** The stale-cache check needs diff -x, which busybox lacks; install.sh skips it there. */
function diffSupportsExclude(): boolean {
  return spawnSync("diff", ["-x", "node_modules", SCRIPT, SCRIPT]).status === 0;
}

function canRun(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

let tmp: string;
let home: string;
let bin: string;
let state: string;
let data: string;
let marketplace: string;
let cursorLink: string;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "ymode-install-sh-"));
  home = join(tmp, "home");
  bin = join(tmp, "bin");
  state = join(tmp, "state");
  data = join(tmp, "data");
  for (const directory of [join(home, ".claude"), join(home, ".cursor"), join(home, ".codex"), bin, state, data]) {
    mkdirSync(directory, { recursive: true });
  }
  writeShim("claude", CLAUDE_SHIM);
  writeShim("codex", CODEX_SHIM);
  writeShim("bun", `#!/bin/sh\nexec "${BUN}" "$@"\n`);
  marketplace = join(data, "ymode/codex-marketplace");
  cursorLink = join(home, ".cursor/plugins/local/ymode");
});

afterEach(() => rmSync(tmp, { recursive: true, force: true }));

function writeShim(name: string, body: string): void {
  // Never write through an existing link: remove whatever is there first.
  const path = join(bin, name);
  rmSync(path, { force: true });
  writeFileSync(path, body);
  chmodSync(path, 0o755);
}

function env(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    HOME: home,
    PATH: `${bin}:/usr/bin:/bin`,
    XDG_DATA_HOME: data,
    CLAUDE_CONFIG_DIR: join(home, ".claude"),
    CODEX_HOME: join(home, ".codex"),
    FAKE_STATE: state,
    TERM: "dumb",
    LC_ALL: "C",
    ...overrides,
  };
}

interface RunOptions {
  /** Expected exit status; null skips the check. */
  expected?: number | null;
  bash?: string;
}

function runScript(args: string[], { expected = 0, bash = "bash" }: RunOptions = {}) {
  const result = spawnSync(bash, [SCRIPT, ...args], {
    env: env(),
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
    timeout: 180_000,
  });
  if (expected !== null && result.status !== expected) {
    throw new Error(`install.sh exited with ${result.status}, expected ${expected}\n${result.stdout}${result.stderr}`);
  }
  return result;
}

function commands(name: string): string[] {
  const log = join(state, `${name}.log`);
  if (!existsSync(log)) return [];
  return readFileSync(log, "utf8")
    .split("\n")
    .filter((line) => line && !READ_ONLY.has(line));
}

function clearLogs(): void {
  for (const name of ["claude", "codex"]) writeFileSync(join(state, `${name}.log`), "");
}

function expectSkillLinks(directory: string): void {
  for (const name of SKILLS) {
    const link = join(directory, name);
    const skill = realpathSync(join(PACKAGE, "skills", name));
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(realpathSync(link)).toBe(skill);
    expect(readlinkSync(link)).toBe(relative(realpathSync(directory), skill));
  }
  expect(readdirSync(directory).length).toBe(SKILLS.length);
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

it("user install registers every harness", () => {
  const result = runScript(["--harness", "claude", "cursor", "codex", "--yes"]);
  expect(realpathSync(cursorLink)).toBe(PACKAGE);
  expect(commands("claude")).toEqual([`plugin marketplace add ${PACKAGE}`, "plugin install ymode@ymode"]);
  expect(commands("codex")).toEqual([`plugin marketplace add ${marketplace}`, "plugin add ymode@ymode --json"]);
  expect(JSON.parse(readFileSync(join(marketplace, ".agents/plugins/marketplace.json"), "utf8"))).toEqual({
    name: "ymode",
    interface: { displayName: "Ymode" },
    plugins: [
      {
        name: "ymode",
        source: { source: "local", path: "./plugins/ymode" },
        policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
        category: "Productivity",
      },
    ],
  });
  const built = join(marketplace, "plugins/ymode");
  expect(existsSync(join(built, "skills/deslop/references/original/instructions.md"))).toBe(true);
  expect(existsSync(join(marketplace, ".generated-by-ymode-install"))).toBe(true);
  const builtVersion = manifestVersion(join(built, ".codex-plugin/plugin.json"));
  expect(builtVersion.startsWith(`${VERSION}+codex.local-`)).toBe(true);
  expect(builtVersion.slice(`${VERSION}+codex.local-`.length)).toMatch(/^\d{8}-\d{6}$/);
  expect(manifestVersion(join(PACKAGE, ".codex-plugin/plugin.json"))).toBe(VERSION);
  expect(result.stdout).toContain("/ymode:ymode");
  expect(result.stdout).toContain("claude --plugin-dir");
  expect(existsSync(join(home, ".claude/skills"))).toBe(false);
});

it("rerun updates instead of reinstalling", () => {
  runScript(["--harness", "claude", "cursor", "codex", "--yes"]);
  const firstBuild = manifestVersion(join(marketplace, "plugins/ymode/.codex-plugin/plugin.json"));
  clearLogs();
  const result = runScript(["--harness", "claude", "cursor", "codex", "--yes"]);
  expect(commands("claude")).toEqual(["plugin marketplace update ymode", "plugin update ymode@ymode"]);
  expect(commands("codex")).toEqual(["plugin add ymode@ymode --json"]);
  expect(result.stdout).toContain("already linked");
  expect(result.stdout).toContain("already registered");
  expect(realpathSync(cursorLink)).toBe(PACKAGE);
  const rebuilt = manifestVersion(join(marketplace, "plugins/ymode/.codex-plugin/plugin.json"));
  expect(rebuilt.startsWith(`${VERSION}+codex.local-`)).toBe(true);
  expect(rebuilt >= firstBuild).toBe(true);
});

it.skipIf(!diffSupportsExclude())("rerun warns when the Claude cache is stale", () => {
  runScript(["--harness", "claude", "--yes"]);
  const cache = join(state, "claude-cache");
  cpSync(PACKAGE, cache, { recursive: true, filter: (source) => !["node_modules", ".DS_Store"].includes(basename(source)) });
  let result = runScript(["--harness", "claude", "--yes"]);
  expect(result.stdout).toContain("up to date");
  expect(result.stderr).not.toContain("differs from this checkout");
  appendFileSync(join(cache, "skills/bro/SKILL.md"), "\nstale\n");
  clearLogs();
  result = runScript(["--harness", "claude", "--yes"]);
  expect(result.stderr).toContain("differs from this checkout");
  expect(result.stderr).toContain(`claude --plugin-dir "${PACKAGE}"`);
  expect(result.stdout).not.toContain("up to date");
  expect(commands("claude")).toEqual(["plugin marketplace update ymode", "plugin update ymode@ymode"]);
});

it("dry run changes nothing", () => {
  const result = runScript(["--dry-run", "--harness", "claude", "cursor", "codex"]);
  expect(existsSync(cursorLink)).toBe(false);
  expect(existsSync(join(data, "ymode"))).toBe(false);
  expect(commands("claude")).toEqual([]);
  expect(commands("codex")).toEqual([]);
  expect(result.stdout).toContain("(dry-run) $ claude plugin install ymode@ymode");
  expect(result.stdout).toContain("nothing was changed");
});

it("project scope matches the TypeScript installer", () => {
  const project = join(tmp, "project with spaces");
  mkdirSync(project);
  runScript(["--project", project, "--harness", "claude", "cursor", "codex", "--yes"]);
  const targets = Object.values(CLIENT_DIRS).map((directory) => join(project, directory));
  for (const target of targets) expectSkillLinks(target);
  const report = install({ source: join(PACKAGE, "skills"), destinations: targets });
  expect(report.linksToCreate).toBe(0);
  expect(report.existingLinks).toBe(SKILLS.length * 3);
  expect(commands("claude")).toEqual([]);
  expect(commands("codex")).toEqual([]);
  clearLogs();
  runScript(["--uninstall", "--project", project, "--harness", "claude", "cursor", "codex", "--yes"]);
  for (const target of targets) expect(existsSync(target)).toBe(false);
});

it("project conflict creates nothing anywhere", () => {
  const project = join(tmp, "project");
  const conflict = join(project, ".agents/skills/deslop");
  mkdirSync(conflict, { recursive: true });
  writeFileSync(join(conflict, "SKILL.md"), "User's existing skill\n");
  const result = runScript(["--project", project, "--harness", "claude", "cursor", "codex", "--yes"], { expected: 1 });
  expect(result.stderr).toContain("would be replaced");
  expect(result.stderr).toContain("Nothing changed");
  expect(existsSync(join(project, ".claude"))).toBe(false);
  expect(existsSync(join(project, ".cursor"))).toBe(false);
  expect(readFileSync(join(conflict, "SKILL.md"), "utf8")).toBe("User's existing skill\n");
  expect(readdirSync(join(project, ".agents/skills")).sort()).toEqual(["deslop"]);
});

it("uninstall removes only what the installer created", () => {
  runScript(["--harness", "claude", "cursor", "codex", "--yes"]);
  const foreign = join(home, ".cursor/skills/my-skill");
  mkdirSync(foreign, { recursive: true });
  writeFileSync(join(foreign, "SKILL.md"), "mine\n");
  const empty = join(home, ".claude/skills");
  mkdirSync(empty);
  clearLogs();
  runScript(["--uninstall", "--harness", "claude", "cursor", "codex", "--yes"]);
  expect(lstatSync(empty).isDirectory()).toBe(true);
  expect(existsSync(cursorLink)).toBe(false);
  expect(existsSync(marketplace)).toBe(false);
  expect(commands("claude")).toEqual(["plugin uninstall ymode@ymode", "plugin marketplace remove ymode"]);
  expect(commands("codex")).toEqual(["plugin remove ymode@ymode --json", "plugin marketplace remove ymode"]);
  expect(readFileSync(join(foreign, "SKILL.md"), "utf8")).toBe("mine\n");
});

it("foreign Cursor plugin is left alone", () => {
  const other = join(tmp, "other-plugin");
  mkdirSync(other);
  mkdirSync(join(home, ".cursor/plugins/local"), { recursive: true });
  symlinkSync(other, cursorLink);
  let result = runScript(["--harness", "cursor", "--yes"], { expected: 1 });
  expect(result.stderr).toContain("not this checkout");
  expect(realpathSync(cursorLink)).toBe(realpathSync(other));
  result = runScript(["--uninstall", "--harness", "cursor", "--yes"]);
  expect(result.stderr).toContain("not this checkout");
  expect(realpathSync(cursorLink)).toBe(realpathSync(other));
});

it("dangling Cursor link is replaced", () => {
  mkdirSync(join(home, ".cursor/plugins/local"), { recursive: true });
  symlinkSync(join(tmp, "moved-away"), cursorLink);
  const result = runScript(["--harness", "cursor", "--yes"]);
  expect(result.stderr).toContain("dangling");
  expect(realpathSync(cursorLink)).toBe(PACKAGE);
});

it("leftover skill links are removed before a plugin install", () => {
  const skillsDir = join(home, ".claude/skills");
  install({ source: join(PACKAGE, "skills"), destinations: [skillsDir], apply: true });
  const foreign = join(skillsDir, "my-skill");
  mkdirSync(foreign);
  writeFileSync(join(foreign, "SKILL.md"), "mine\n");
  let result = runScript(["--harness", "claude"]);
  expect(result.stderr).toContain("would duplicate");
  expect(result.stderr).toContain("keeping them");
  expect(lstatSync(join(skillsDir, "ymode")).isSymbolicLink()).toBe(true);
  clearLogs();
  result = runScript(["--harness", "claude", "--yes"]);
  expect(result.stdout).toContain(`removed ${SKILLS.length} skill link(s)`);
  expect(readdirSync(skillsDir).sort()).toEqual(["my-skill"]);
  expect(readFileSync(join(foreign, "SKILL.md"), "utf8")).toBe("mine\n");
  expect(commands("claude")).toEqual(["plugin marketplace update ymode", "plugin update ymode@ymode"]);
});

it("falls back to skill links without a TypeScript runtime or CLI", () => {
  writeShim("bun", BROKEN_SHIM);
  writeShim("node", BROKEN_SHIM);
  let result = runScript(["--harness", "codex", "--yes"]);
  expectSkillLinks(join(home, ".codex/skills"));
  expect(result.stdout).toContain("needed to build the Codex plugin");
  expect(result.stdout).toContain("$ymode");
  expect(commands("codex")).toEqual([]);
  rmSync(join(bin, "claude"));
  result = runScript(["--harness", "claude", "--yes"]);
  expectSkillLinks(join(home, ".claude/skills"));
  expect(result.stdout).toContain("claude CLI not on PATH");
  expect(result.stdout).toContain("/ymode");
});

it("flag errors change nothing", () => {
  let result = runScript(["--harness", "bogus"], { expected: 2 });
  expect(result.stderr).toContain("Valid names");
  result = runScript(["--project", join(tmp, "missing"), "--harness", "claude"], { expected: 2 });
  expect(result.stderr).toContain("does not exist");
  result = runScript([], { expected: 2 });
  expect(result.stderr).toContain("No terminal");
  result = runScript(["--dry-run", "--harness", "claude", "--harness", "claude,claude"]);
  expect(count(result.stdout, "Install plugin ymode@ymode")).toBe(1);
  expect(existsSync(cursorLink)).toBe(false);
  expect(existsSync(join(data, "ymode"))).toBe(false);
  expect(commands("claude")).toEqual([]);
});

it.skipIf(!canRun("/bin/bash"))("runs under the system bash", () => {
  const result = runScript(["--harness", "claude", "cursor", "codex", "--yes"], { bash: "/bin/bash" });
  expect(realpathSync(cursorLink)).toBe(PACKAGE);
  expect(result.stdout).toContain("ymode@ymode");
  const version = spawnSync("/bin/bash", ["-c", "echo $BASH_VERSION"], { encoding: "utf8" }).stdout.trim();
  expect(version).not.toBe("");
});

it("parses under bash -n and is executable", () => {
  const syntax = spawnSync("bash", ["-n", SCRIPT], { encoding: "utf8" });
  expect(syntax.status, syntax.stderr).toBe(0);
  expect(canRun(SCRIPT)).toBe(true);
});

it.skipIf(!SHELLCHECK)("passes shellcheck", () => {
  const lint = spawnSync(SHELLCHECK ?? "shellcheck", ["--shell=bash", SCRIPT], { encoding: "utf8" });
  expect(lint.status, lint.stdout + lint.stderr).toBe(0);
});
