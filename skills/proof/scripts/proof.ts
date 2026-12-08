// Proof recorder: drives a real browser with real input, draws the overlay, and assembles
// the recording into an mp4 with chapters and an end card.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cardHtml, chapterMetadata, holdMs, keepRanges, mapTime, type Cut, type ProofCase } from "./timeline.ts";

export { type ProofCase } from "./timeline.ts";

const here = dirname(fileURLToPath(import.meta.url));
export const overlayPath = join(here, "overlay.js");

type Page = any;
type Locator = any;
type Browser = any;

export interface PlaywrightSource {
  module: any;
  from: string;
}

// Prefer the project's own Playwright; fall back to the copy installed in this skill's folder.
export function resolvePlaywright(cwd = process.cwd()): PlaywrightSource {
  const fromEnv = process.env.PROOF_PLAYWRIGHT;
  const attempts: Array<[string, string]> = [];
  if (fromEnv) attempts.push([fromEnv, "PROOF_PLAYWRIGHT"]);
  for (const name of ["playwright", "@playwright/test", "playwright-core"]) attempts.push([name, `project (${cwd})`]);
  attempts.push([join(here, "node_modules", "playwright-core"), "skill copy"]);
  const req = createRequire(join(resolve(cwd), "package.json"));
  for (const [id, from] of attempts) {
    try {
      const module = req(id);
      if (module?.chromium) return { module, from: `${from}: ${req.resolve(id)}` };
    } catch {
      // try the next source
    }
  }
  throw new Error(`No Playwright found from ${cwd} or the skill folder. Run: node ${join(here, "proof-cli.ts")} setup`);
}

export async function launchBrowser(pw: PlaywrightSource): Promise<Browser> {
  const errors: string[] = [];
  for (const options of [{}, { channel: "chrome" }, { channel: "msedge" }]) {
    try {
      return await pw.module.chromium.launch(options);
    } catch (error) {
      errors.push(String((error as Error).message).split("\n")[0]);
    }
  }
  throw new Error(`No Chromium could launch with ${pw.from}.\n${errors.join("\n")}\nInstall one with: npx playwright-core install chromium`);
}

export interface ProofOptions {
  out: string;
  title: string;
  /** What described the work: "the prompt", an issue URL, a ticket id, a spec path. Shown only on a title card. */
  source?: string;
  /** Add an opening card with the title, source, and code state. Off unless the user asks for it. */
  titleCard?: boolean;
  /** Every case, including the ones that cannot be shown on camera. */
  cases: ProofCase[];
  viewport?: { width: number; height: number };
  /** Extra Playwright context options, such as storageState or baseURL. */
  context?: Record<string, unknown>;
  cwd?: string;
}

interface Mark {
  case: number;
  start: number;
  end?: number;
  failed: string[];
}

export class Recorder {
  readonly page: Page;
  private readonly t0: number;
  private readonly marks: Mark[] = [];
  private readonly cuts: Cut[] = [];
  private current: Mark | null = null;
  private words = 0;
  private barState: [number | null, number, string | null] = [null, 0, null];
  private noteState: string | null = null;
  private readonly options: ProofOptions & { viewport: { width: number; height: number } };
  private readonly browser: Browser;
  private readonly context: any;
  private readonly pw: PlaywrightSource;

  constructor(options: ProofOptions & { viewport: { width: number; height: number } }, browser: Browser, context: any, page: Page, pw: PlaywrightSource) {
    this.options = options;
    this.browser = browser;
    this.context = context;
    this.pw = pw;
    this.page = page;
    this.t0 = Date.now();
    page.on("load", () => this.restore().catch(() => {}));
  }

  private now() {
    return (Date.now() - this.t0) / 1000;
  }

  private async draw(fn: string, ...args: unknown[]) {
    await this.page.evaluate(([name, rest]: [string, unknown[]]) => (window as any).__proof[name](...rest), [fn, args]);
  }

  // A navigation wipes the overlay; put the bar and note back.
  private async restore() {
    await this.page.waitForFunction(() => (window as any).__proof, null, { timeout: 5000 });
    if (this.barState[2]) await this.draw("bar", ...this.barState);
    if (this.noteState) await this.draw("note", this.noteState);
  }

  private count(text?: string | null) {
    if (text) this.words += text.trim().split(/\s+/).length;
  }

  /** Wait long enough to read every word drawn since the last hold. */
  async hold(extraMs = 0) {
    await this.page.waitForTimeout(holdMs(this.words) + extraMs);
    this.words = 0;
  }

  async case(title: string) {
    const index = this.options.cases.findIndex((c) => c.title === title);
    if (index < 0) throw new Error(`Case not in the plan: ${title}`);
    if (this.options.cases[index].status !== "camera") throw new Error(`Case is not marked camera: ${title}`);
    await this.endCase();
    await this.draw("clear");
    await this.note(null);
    this.current = { case: index, start: this.now(), failed: [] };
    this.marks.push(this.current);
    const onCamera = this.options.cases.filter((c) => c.status === "camera");
    this.barState = [onCamera.indexOf(this.options.cases[index]) + 1, onCamera.length, title];
    await this.draw("bar", ...this.barState);
    this.count(title);
    await this.hold(400);
  }

  private async endCase() {
    if (!this.current) return;
    await this.page.waitForTimeout(500);
    this.current.end = this.now();
    this.current = null;
  }

  async note(text: string | null) {
    this.noteState = text;
    await this.draw("note", text);
    this.count(text);
  }

  private async box(target: Locator) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (!box) throw new Error(`Not visible: ${target}`);
    return box;
  }

  async highlight(target: Locator, label?: string) {
    await this.draw("highlight", await this.box(target), label ?? null);
    this.count(label);
  }

  async arrow(target: Locator, label: string) {
    await this.draw("arrow", await this.box(target), label);
    this.count(label);
  }

  async clear() {
    await this.draw("clear");
  }

  /** Point at the target, then click it with the real mouse. */
  async click(target: Locator, label?: string) {
    const box = await this.box(target);
    if (label) {
      await this.arrow(target, label);
      await this.hold();
    }
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await this.page.mouse.move(x, y, { steps: 18 });
    await this.page.waitForTimeout(250);
    await this.page.mouse.click(x, y);
    await this.page.waitForTimeout(300);
    if (label) await this.clear();
  }

  /** Click the field, clear it with real keys, and type with the real keyboard. */
  async type(target: Locator, text: string, label?: string) {
    await this.click(target, label);
    await this.page.keyboard.press("ControlOrMeta+A");
    await this.page.keyboard.press("Backspace");
    await this.page.keyboard.type(text, { delay: 45 });
    await this.page.waitForTimeout(300);
  }

  async press(key: string) {
    await this.page.keyboard.press(key);
    await this.page.waitForTimeout(300);
  }

  /**
   * Show a verdict that comes from the app, never from the script: the check polls until it
   * passes or times out, and the badge shows what actually happened.
   */
  async expect(label: string, check: () => Promise<boolean>, timeoutMs = 5000) {
    const deadline = Date.now() + timeoutMs;
    let ok = false;
    while (!ok && Date.now() < deadline) {
      ok = await check().catch(() => false);
      if (!ok) await this.page.waitForTimeout(150);
    }
    if (!ok) this.current?.failed.push(label);
    await this.draw("verdict", ok, label);
    this.count(label);
    await this.hold(600);
    return ok;
  }

  /** Waits that show nothing new, such as a page load. Long waits are cut from the video. */
  async idle<T>(work: () => Promise<T>): Promise<T> {
    const start = this.now();
    const result = await work();
    const end = this.now();
    if (end - start > 1.5) {
      this.cuts.push({ start: start + 0.4, end: end - 0.4 });
      await this.draw("note", `⏩ ${(end - start).toFixed(1)} s of waiting cut`);
      await this.page.waitForTimeout(900);
      await this.draw("note", this.noteState);
    }
    return result;
  }

  async finish() {
    await this.endCase();
    const video = this.page.video();
    await this.context.close();
    const raw = join(this.options.out, "raw.webm");
    renameSync(await video.path(), raw);
    const failed = new Map(this.marks.map((m) => [m.case, m.failed]));
    const result = await assemble({
      browser: this.browser,
      raw,
      out: this.options.out,
      title: this.options.title,
      source: this.options.source,
      titleCard: this.options.titleCard,
      viewport: this.options.viewport,
      cases: this.options.cases.map((c, i) => (failed.get(i)?.length ? { ...c, failed: failed.get(i) } : c)),
      marks: this.marks.map((m) => ({ case: m.case, start: m.start, end: m.end ?? m.start })),
      cuts: this.cuts,
      cwd: this.options.cwd,
    });
    await this.browser.close();
    return { ...result, playwright: this.pw.from };
  }
}

export async function web(options: ProofOptions): Promise<Recorder> {
  const viewport = options.viewport ?? { width: 1280, height: 720 };
  mkdirSync(options.out, { recursive: true });
  const pw = resolvePlaywright(options.cwd);
  const browser = await launchBrowser(pw);
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    bypassCSP: true,
    recordVideo: { dir: join(options.out, ".raw"), size: viewport },
    ...options.context,
  });
  await context.addInitScript({ path: overlayPath });
  const page = await context.newPage();
  return new Recorder({ ...options, viewport }, browser, context, page, pw);
}

export interface AssembleInput {
  browser: Browser;
  raw: string;
  out: string;
  title: string;
  source?: string;
  /** Add an opening card with the title, source, and code state. Off unless the user asks for it. */
  titleCard?: boolean;
  viewport: { width: number; height: number };
  cases: ProofCase[];
  /** Case spans in seconds of the raw video. */
  marks: Array<{ case: number; start: number; end: number }>;
  cuts: Cut[];
  cwd?: string;
}

function git(args: string[], cwd?: string) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

export function ffprobeDuration(file: string) {
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).trim());
}

async function renderPng(browser: Browser, html: string, file: string, viewport: { width: number; height: number }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.screenshot({ path: file });
  await page.close();
}

// Only for a requested title card. A commit names the code only when nothing is uncommitted.
function titleMeta(input: AssembleInput): Array<[string, string]> {
  const meta: Array<[string, string]> = [];
  if (input.source) meta.push(["Source", input.source]);
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"], input.cwd);
  if (branch) {
    const dirty = git(["status", "--porcelain"], input.cwd) !== "";
    meta.push(["Code", dirty ? `${branch} + uncommitted changes` : `${branch} @ ${git(["rev-parse", "--short", "HEAD"], input.cwd)}`]);
  }
  meta.push(["Recorded", new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC"]);
  return meta;
}

export async function assemble(input: AssembleInput) {
  const { out, viewport } = input;
  const end = cardHtml({ kind: "end", title: input.title, meta: [], cases: input.cases });
  await renderPng(input.browser, end.html, join(out, "end.png"), viewport);
  const titleCard = input.titleCard ? cardHtml({ kind: "title", title: input.title, meta: titleMeta(input), cases: input.cases }) : null;
  if (titleCard) await renderPng(input.browser, titleCard.html, join(out, "title.png"), viewport);

  const rawDuration = ffprobeDuration(input.raw);
  const keep = keepRanges(rawDuration, input.cuts);
  const titleSec = titleCard ? titleCard.holdMs / 1000 : 0;
  const endSec = end.holdMs / 1000;
  const { width, height } = viewport;
  const norm = `fps=30,scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p`;
  // Inputs: [title card], recording, end card, chapter metadata.
  const inputs = [
    ...(titleCard ? ["-loop", "1", "-t", String(titleSec), "-i", join(out, "title.png")] : []),
    "-i", input.raw,
    "-loop", "1", "-t", String(endSec), "-i", join(out, "end.png"),
    "-i", join(out, "chapters.txt"),
  ];
  const rawIn = titleCard ? 1 : 0;
  const parts = keep.map(([a, b], i) => `[${rawIn}:v]trim=start=${a}:end=${b},setpts=PTS-STARTPTS,${norm}[k${i}]`);
  const segments = [...(titleCard ? ["[t]"] : []), ...keep.map((_, i) => `[k${i}]`), "[e]"];
  const filter = [
    ...(titleCard ? [`[0:v]${norm},fade=t=out:st=${titleSec - 0.35}:d=0.35[t]`] : []),
    ...parts,
    `[${rawIn + 1}:v]${norm},fade=t=in:st=0:d=0.35[e]`,
    `${segments.join("")}concat=n=${segments.length}:v=1:a=0[v]`,
  ].join(";");

  const chapters = input.marks.map((m) => ({
    title: `${input.cases.filter((c) => c.status === "camera").indexOf(input.cases[m.case]) + 1}. ${input.cases[m.case].title}`,
    start: titleSec + mapTime(m.start, input.cuts),
    end: titleSec + mapTime(m.end, input.cuts),
  }));
  const total = titleSec + keep.reduce((s, [a, b]) => s + (b - a), 0) + endSec;
  const extra = titleCard ? [{ title: "Title", start: 0, end: titleSec }] : [];
  writeFileSync(join(out, "chapters.txt"), chapterMetadata(input.title, [...extra, ...chapters, { title: "Summary", start: total - endSec, end: total }]));

  const mp4 = join(out, "proof.mp4");
  const metaIn = String(rawIn + 2);
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-y",
    ...inputs,
    "-filter_complex", filter, "-map", "[v]", "-map_metadata", metaIn, "-map_chapters", metaIn,
    "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-movflags", "+faststart", mp4,
  ]);

  // One still per case, taken just before the case ends: the state its verdict describes.
  const stills = chapters.map((c, i) => {
    const file = join(out, `case-${String(i + 1).padStart(2, "0")}.png`);
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(Math.max(c.start, c.end - 0.3)), "-i", mp4, "-frames:v", "1", file]);
    return file;
  });

  // A fixed 24-frame contact sheet, whatever the length, for checking the video at a glance.
  const sheet = join(out, "sheet.png");
  const duration = ffprobeDuration(mp4);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", mp4, "-vf", `fps=24/${duration},scale=480:-1,tile=4x6:padding=4`, "-frames:v", "1", sheet]);

  const failedChecks = input.cases.flatMap((c) => (c.failed ?? []).map((check) => ({ case: c.title, check })));
  const summary = {
    ok: failedChecks.length === 0,
    failedChecks,
    video: mp4,
    sheet,
    duration: Number(duration.toFixed(1)),
    sizeMiB: Number((readFileSync(mp4).byteLength / 1048576).toFixed(1)),
    chapters: chapters.map((c, i) => ({ ...c, start: Number(c.start.toFixed(1)), end: Number(c.end.toFixed(1)), still: stills[i] })),
    cases: input.cases,
    cutSeconds: Number(input.cuts.reduce((s, c) => s + c.end - c.start, 0).toFixed(1)),
  };
  writeFileSync(join(out, "summary.json"), JSON.stringify(summary, null, 2));
  return summary;
}

export function hasFfmpeg() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
