#!/usr/bin/env node
// proof-cli: doctor, setup, cli (record terminal commands), annotate (draw on an existing recording).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assemble, ffprobeDuration, hasFfmpeg, launchBrowser, overlayPath, resolvePlaywright } from "./proof.ts";
import { capture } from "./pty.ts";
import { holdMs, type Cut, type ProofCase } from "./timeline.ts";

const here = dirname(fileURLToPath(import.meta.url));

function usage(): never {
  console.error(`usage:
  proof-cli doctor [--cwd DIR]
  proof-cli setup [--browser]
  proof-cli cli SCENES.json --out DIR
  proof-cli annotate VIDEO TIMELINE.json --out DIR`);
  process.exit(2);
}

function flag(args: string[], name: string) {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
}

function newOutDir(dir: string | undefined) {
  if (!dir) usage();
  const out = resolve(dir);
  mkdirSync(out, { recursive: true });
  return out;
}

async function doctor(args: string[]) {
  const cwd = resolve(flag(args, "--cwd") ?? process.cwd());
  const report: Record<string, string> = {};
  report.ffmpeg = hasFfmpeg() ? execFileSync("ffmpeg", ["-version"], { encoding: "utf8" }).split("\n")[0] : "MISSING: install ffmpeg";
  report.pty = spawnSync("script", ["-q", "/dev/null", "true"], { stdio: "ignore" }).error ? "MISSING: the `script` command" : "script";
  report.xterm = existsSync(join(here, "node_modules", "@xterm", "xterm")) ? "skill copy" : "missing: run setup (needed for cli)";
  try {
    const pw = resolvePlaywright(cwd);
    report.playwright = pw.from;
    const browser = await launchBrowser(pw);
    report.browser = `${browser.browserType().name()} ${browser.version()}`;
    await browser.close();
  } catch (error) {
    report.playwright ??= "missing";
    report.browser = `cannot launch: ${String((error as Error).message).split("\n")[0]}`;
  }
  for (const [k, v] of Object.entries(report)) console.log(`${k.padEnd(10)} ${v}`);
}

function setup(args: string[]) {
  const bun = spawnSync("bun", ["--version"], { stdio: "ignore" }).status === 0;
  const install = bun ? ["bun", ["install", "--frozen-lockfile"]] : ["npm", ["install", "--no-audit", "--no-fund"]];
  const result = spawnSync(install[0] as string, install[1] as string[], { cwd: here, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
  if (args.includes("--browser")) {
    const r = spawnSync(process.execPath, [join(here, "node_modules", "playwright-core", "cli.js"), "install", "chromium"], { stdio: "inherit" });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
}

interface CliStep {
  run: string;
  expect?: { exit?: number; match?: string; label?: string };
  highlight?: Array<{ match: string; label?: string }>;
  note?: string;
  /** Print the command and its output at once, for setup a viewer only needs to see happened. */
  fast?: boolean;
}

interface CliScenes {
  title: string;
  source?: string;
  titleCard?: boolean;
  cwd?: string;
  cols?: number;
  rows?: number;
  env?: Record<string, string>;
  cases: Array<ProofCase & { steps?: CliStep[] }>;
}


const playerHtml = (cols: number, rows: number) => `<!doctype html><meta charset="utf-8"><style>
  html,body{margin:0;height:100%;background:#0f1220}
  #frame{position:absolute;inset:18px 18px 64px 18px;border-radius:10px;background:#161a2b;box-shadow:0 10px 40px rgba(0,0,0,.45);overflow:hidden}
  #chrome{height:30px;display:flex;align-items:center;gap:7px;padding:0 12px;background:#1f2438}
  #chrome i{width:11px;height:11px;border-radius:50%;background:#3a4060}
  #term{padding:10px 14px}
</style><div id="frame"><div id="chrome"><i></i><i></i><i></i></div><div id="term"></div></div><script>window.__size=${JSON.stringify({ cols, rows })}</script>`;

// Replays captured output in xterm.js. Gaps longer than 1.2 s are shortened and flagged.
async function player(data: any) {
  const w = window as any;
  const proof = w.__proof;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const term = new w.Terminal({ cols: w.__size.cols, rows: w.__size.rows, fontSize: 16, fontFamily: "Menlo, 'DejaVu Sans Mono', monospace", theme: { background: "#161a2b" }, cursorBlink: false });
  const host = document.getElementById("term") as HTMLElement;
  term.open(host);
  // Grow the font until the grid fills the frame, so text stays readable at chat size.
  const screen0 = term.element.querySelector(".xterm-screen").getBoundingClientRect();
  const room = { width: host.clientWidth - 28, height: (document.getElementById("frame") as HTMLElement).clientHeight - 30 - 20 };
  term.options.fontSize = Math.floor(16 * Math.min(room.width / screen0.width, room.height / screen0.height));
  const write = (s: string) => new Promise<void>((r) => term.write(s, r));
  const find = (pattern: string) => {
    const re = new RegExp(pattern);
    const buffer = term.buffer.active;
    const screen = term.element.querySelector(".xterm-screen").getBoundingClientRect();
    const cw = screen.width / term.cols;
    const ch = screen.height / term.rows;
    for (let y = buffer.viewportY + term.rows - 1; y >= buffer.viewportY; y--) {
      const line = buffer.getLine(y)?.translateToString(true) ?? "";
      const m = re.exec(line);
      if (m) return { x: screen.left + m.index * cw, y: screen.top + (y - buffer.viewportY) * ch, width: Math.max(cw, m[0].length * cw), height: ch };
    }
    return null;
  };
  const missing: string[] = [];
  for (const scene of data.scenes) {
    await w.proofMark("start", scene.case);
    term.reset();
    proof.clear();
    proof.note(null);
    proof.bar(scene.index, scene.total, scene.title);
    await sleep(scene.hold);
    for (const step of scene.steps) {
      proof.clear();
      proof.note(step.note ?? null);
      await write("\x1b[38;5;111m$\x1b[0m ");
      if (step.fast) await write(step.run);
      else
        for (const ch of step.run) {
          await write(ch);
          await sleep(32);
        }
      await sleep(step.fast ? 120 : 350);
      await write("\r\n");
      let last = 0;
      for (const [t, chunk] of step.chunks) {
        const gap = step.fast ? 0 : t - last;
        last = t;
        if (gap > 1.2) {
          proof.note(`⏩ ${gap.toFixed(1)} s of waiting shortened`);
          await sleep(900);
          proof.note(step.note ?? null);
        } else await sleep(gap * 1000);
        await write(chunk);
      }
      await sleep(400);
      for (const h of step.highlight ?? []) {
        const rect = find(h.match);
        if (rect) proof.highlight(rect, h.label ?? null, 1);
        else missing.push(h.match);
      }
      if (step.verdict) proof.verdict(step.verdict.ok, step.verdict.label);
      await sleep(step.hold);
    }
    await sleep(500);
    await w.proofMark("end", scene.case);
  }
  return missing;
}

async function cli(args: string[]) {
  const out = newOutDir(flag(args, "--out"));
  const file = args[0] ?? usage();
  const scenes = JSON.parse(readFileSync(file, "utf8")) as CliScenes;
  const cwd = resolve(dirname(resolve(file)), scenes.cwd ?? ".");
  const cols = scenes.cols ?? 88;
  const rows = scenes.rows ?? 22;
  const camera = scenes.cases.filter((c) => c.status === "camera");
  const cases: ProofCase[] = [];
  const played = [];
  for (const [i, c] of scenes.cases.entries()) {
    const { steps = [], ...rest } = c;
    if (c.status !== "camera") {
      cases.push(rest);
      continue;
    }
    const failed: string[] = [];
    const stepData = [];
    for (const step of steps) {
      const got = await capture(step.run, cwd, cols, rows, scenes.env ?? {});
      let verdict: { ok: boolean; label: string } | undefined;
      if (step.expect) {
        const exitOk = step.expect.exit === undefined || got.exit === step.expect.exit;
        const matchOk = step.expect.match === undefined || new RegExp(step.expect.match, "m").test(got.output);
        const label = step.expect.label ?? `exit ${got.exit}`;
        verdict = { ok: exitOk && matchOk, label: exitOk && matchOk ? label : `${label} (got exit ${got.exit}${matchOk ? "" : ", text missing"})` };
        if (!verdict.ok) failed.push(label);
      }
      const words = [step.note, ...(step.highlight ?? []).map((h) => h.label), verdict?.label].filter(Boolean).join(" ").split(/\s+/).filter(Boolean).length;
      stepData.push({ run: step.run, fast: step.fast, note: step.note, chunks: got.chunks, highlight: step.highlight, verdict, hold: step.fast && !words ? 300 : holdMs(words) + 600, exit: got.exit });
    }
    cases.push(failed.length ? { ...rest, failed } : rest);
    played.push({ case: i, index: camera.indexOf(c) + 1, total: camera.length, title: c.title, hold: holdMs(c.title.split(/\s+/).length), steps: stepData });
  }
  writeFileSync(join(out, "capture.json"), JSON.stringify(played, null, 2));

  const xterm = join(here, "node_modules", "@xterm", "xterm");
  if (!existsSync(xterm)) throw new Error(`xterm.js is not installed. Run: node ${join(here, "proof-cli.ts")} setup`);
  const pw = resolvePlaywright();
  const browser = await launchBrowser(pw);
  const viewport = { width: 1280, height: 720 };
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, recordVideo: { dir: join(out, ".raw"), size: viewport } });
  await context.addInitScript({ path: overlayPath });
  const page = await context.newPage();
  const t0 = Date.now();
  const marks: Array<{ case: number; start: number; end: number }> = [];
  await page.exposeFunction("proofMark", (kind: string, index: number) => {
    const t = (Date.now() - t0) / 1000;
    if (kind === "start") marks.push({ case: index, start: t, end: t });
    else marks[marks.length - 1].end = t;
  });
  await page.setContent(playerHtml(cols, rows));
  await page.addStyleTag({ path: join(xterm, "css", "xterm.css") });
  await page.addScriptTag({ path: join(xterm, "lib", "xterm.js") });
  await page.waitForFunction(() => (window as any).__proof && (window as any).Terminal);
  const missing = await page.evaluate(player, { scenes: played });
  const video = page.video();
  await context.close();
  const raw = join(out, "raw.webm");
  renameSync(await video.path(), raw);
  const summary = await assemble({ browser, raw, out, title: scenes.title, source: scenes.source, titleCard: scenes.titleCard, viewport, cases, marks, cuts: [{ start: 0, end: Math.max(0, marks[0].start - 0.2) }], cwd });
  await browser.close();
  console.log(JSON.stringify({ ...summary, ok: summary.ok && missing.length === 0, highlightsNotFound: missing, playwright: pw.from }, null, 2));
}

interface Timeline {
  title: string;
  source?: string;
  titleCard?: boolean;
  cases: ProofCase[];
  scenes: Array<{ case: string; start: number; end: number }>;
  marks?: Array<{ at: number; until: number; highlight?: Rect; arrow?: Rect; verdict?: boolean; note?: string; label?: string }>;
  cuts?: Cut[];
}
type Rect = { x: number; y: number; width: number; height: number };

// Draw overlays onto a recording made by another tool (a simulator, a host's screen recorder).
async function annotate(args: string[]) {
  const out = newOutDir(flag(args, "--out"));
  const [videoFile, timelineFile] = args;
  if (!videoFile || !timelineFile) usage();
  const timeline = JSON.parse(readFileSync(timelineFile, "utf8")) as Timeline;
  const [srcW, srcH] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", videoFile], { encoding: "utf8" }).trim().split(",").map(Number);
  const scale = Math.min(1, 1280 / Math.max(srcW, srcH));
  const even = (n: number) => Math.round((n * scale) / 2) * 2;
  const viewport = { width: even(srcW), height: even(srcH) };
  const sx = viewport.width / srcW;
  const camera = timeline.cases.filter((c) => c.status === "camera");
  const marks = timeline.marks ?? [];
  const bounds = [...new Set([0, ...timeline.scenes.flatMap((s) => [s.start, s.end]), ...marks.flatMap((m) => [m.at, m.until])])].sort((a, b) => a - b);

  const pw = resolvePlaywright();
  const browser = await launchBrowser(pw);
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><style>html,body{margin:0;background:transparent}</style>`);
  await page.addScriptTag({ path: overlayPath });
  const layers: Array<{ file: string; from: number; to: number }> = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    const [from, to] = [bounds[i], bounds[i + 1]];
    const mid = (from + to) / 2;
    const scene = timeline.scenes.find((s) => s.start <= mid && mid < s.end);
    const active = marks.filter((m) => m.at <= mid && mid < m.until);
    if (!scene && active.length === 0) continue;
    const scaled = (r: Rect) => ({ x: r.x * sx, y: r.y * sx, width: r.width * sx, height: r.height * sx });
    await page.evaluate(
      ([bar, items]: [any, any[]]) => {
        const p = (window as any).__proof;
        p.clear();
        p.note(null);
        p.bar(...bar);
        for (const m of items) {
          if (m.highlight) p.highlight(m.highlight, m.label ?? null);
          if (m.arrow) p.arrow(m.arrow, m.label ?? "");
          if (m.verdict !== undefined) p.verdict(m.verdict, m.label ?? "");
          if (m.note) p.note(m.note);
        }
      },
      [
        scene ? [camera.findIndex((c) => c.title === scene.case) + 1, camera.length, scene.case] : [null, 0, null],
        active.map((m) => ({ ...m, highlight: m.highlight && scaled(m.highlight), arrow: m.arrow && scaled(m.arrow) })),
      ],
    );
    await page.waitForTimeout(450);
    const file = join(out, `layer-${String(layers.length).padStart(3, "0")}.png`);
    await page.screenshot({ path: file, omitBackground: true });
    layers.push({ file, from, to });
  }
  await page.close();

  const annotated = join(out, "annotated.mp4");
  const inputs = layers.flatMap((l) => ["-i", l.file]);
  const chain = layers.map((l, i) => `[${i === 0 ? "base" : `v${i}`}][${i + 1}:v]overlay=0:0:enable='between(t,${l.from},${l.to})'[v${i + 1}]`);
  const filter = [`[0:v]scale=${viewport.width}:${viewport.height},setsar=1[base]`, ...chain].join(";");
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", videoFile, ...inputs, "-filter_complex", filter, "-map", layers.length ? `[v${layers.length}]` : "[base]", "-an", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", annotated]);
  const summary = await assemble({
    browser,
    raw: annotated,
    out,
    title: timeline.title,
    source: timeline.source,
    titleCard: timeline.titleCard,
    viewport,
    cases: timeline.cases,
    marks: timeline.scenes.map((s) => ({ case: timeline.cases.findIndex((c) => c.title === s.case), start: s.start, end: s.end })),
    cuts: timeline.cuts ?? [],
  });
  await browser.close();
  console.log(JSON.stringify({ ...summary, sourceSeconds: ffprobeDuration(videoFile) }, null, 2));
}

const [command, ...rest] = process.argv.slice(2);
const commands: Record<string, (args: string[]) => unknown> = { doctor, setup, cli, annotate };
if (!command || !commands[command]) usage();
await commands[command](rest);
