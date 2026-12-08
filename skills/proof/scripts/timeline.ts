// Pure timing and card helpers shared by the web, CLI, and annotate paths.

export interface ProofCase {
  title: string;
  /** camera: shown in the video. tests: covered only by automated tests. none: not covered. */
  status: "camera" | "tests" | "none";
  /** Required for tests and none: why the case is not on camera. */
  why?: string;
  /** Filled by the recorder: checks that failed on camera. */
  failed?: string[];
}

export interface Cut {
  start: number;
  end: number;
}

/** Time to read the words a frame adds: one second per three words, at least 1.5 s. */
export function holdMs(words: number) {
  return Math.max(1500, Math.ceil((words / 3) * 1000));
}

/** The spans of [0, duration] left after removing the cuts. */
export function keepRanges(duration: number, cuts: Cut[]): Array<[number, number]> {
  const sorted = cuts
    .map((c) => ({ start: Math.max(0, c.start), end: Math.min(duration, c.end) }))
    .filter((c) => c.end > c.start)
    .sort((a, b) => a.start - b.start);
  const keep: Array<[number, number]> = [];
  let at = 0;
  for (const cut of sorted) {
    if (cut.start > at) keep.push([at, cut.start]);
    at = Math.max(at, cut.end);
  }
  if (duration > at) keep.push([at, duration]);
  return keep;
}

/** Where a moment of the raw recording lands after the cuts are removed. */
export function mapTime(t: number, cuts: Cut[]) {
  let removed = 0;
  for (const cut of cuts) {
    if (t >= cut.end) removed += cut.end - cut.start;
    else if (t > cut.start) removed += t - cut.start;
  }
  return t - removed;
}

const escapeMeta = (s: string) => s.replace(/[=;#\\\n]/g, (c) => (c === "\n" ? " " : `\\${c}`));

export function chapterMetadata(title: string, chapters: Array<{ title: string; start: number; end: number }>) {
  const lines = [";FFMETADATA1", `title=${escapeMeta(title)}`];
  for (const c of chapters) {
    lines.push("[CHAPTER]", "TIMEBASE=1/1000", `START=${Math.round(c.start * 1000)}`, `END=${Math.round(c.end * 1000)}`, `title=${escapeMeta(c.title)}`);
  }
  return `${lines.join("\n")}\n`;
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

export function caseMark(c: ProofCase) {
  if (c.status === "camera") return c.failed?.length ? { icon: "✗", color: "#c62828", note: `Failed on camera: ${c.failed.join("; ")}` } : { icon: "✓", color: "#0f8a4c", note: "Shown on camera" };
  if (c.status === "tests") return { icon: "◐", color: "#b26a00", note: `Tests only: ${c.why ?? "reason not given"}` };
  return { icon: "—", color: "#6b7280", note: `Not covered: ${c.why ?? "reason not given"}` };
}

/** HTML for the title or end card, plus the number of words a viewer has to read. */
export function cardHtml(input: { kind: "title" | "end"; title: string; meta: Array<[string, string]>; cases: ProofCase[] }) {
  const camera = input.cases.filter((c) => c.status === "camera").length;
  const small = input.cases.length > 8;
  const rows =
    input.kind === "end"
      ? input.cases
          .map((c) => {
            const m = caseMark(c);
            return `<li><b style="color:${m.color}">${m.icon}</b><span>${escapeHtml(c.title)}<em>${escapeHtml(m.note)}</em></span></li>`;
          })
          .join("")
      : "";
  const meta = input.meta.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join("");
  const heading = escapeHtml(input.title);
  const lede = input.kind === "title" ? `${camera} case${camera === 1 ? "" : "s"} on camera, ${input.cases.length - camera} more listed at the end` : "";
  const html = `<!doctype html><meta charset="utf-8"><style>
    html,body{margin:0;height:100%;background:#0f1220;color:#f3f4f8;font:18px/1.4 system-ui,-apple-system,'Segoe UI',sans-serif}
    main{box-sizing:border-box;height:100%;padding:56px 72px;display:flex;flex-direction:column;justify-content:center;gap:22px}
    .tag{align-self:flex-start;background:#e5195f;color:#fff;border-radius:999px;padding:3px 14px;font-weight:700;font-size:15px;letter-spacing:.04em}
    h1{margin:0;font-size:${input.kind === "title" ? 48 : 38}px;line-height:1.15}
    p{margin:0;color:#b8bccb;font-size:20px}
    dl{margin:0;display:grid;gap:6px;font-size:18px}dl div{display:flex;gap:12px}dt{color:#8d92a6;min-width:86px}dd{margin:0;color:#dfe2ec}
    ul{margin:0;padding:0;list-style:none;display:grid;gap:${small ? 6 : 10}px;font-size:${small ? 18 : 22}px}
    li{display:flex;gap:14px;align-items:baseline}li b{width:20px;text-align:center;font-size:1.15em}
    li em{display:block;font-style:normal;color:#9aa0b4;font-size:.82em}
  </style><main><span class="tag">${input.kind === "end" ? "SUMMARY" : "PROOF"}</span><h1>${heading}</h1>${lede ? `<p>${lede}</p>` : ""}${rows ? `<ul>${rows}</ul>` : ""}${input.kind === "title" ? `<dl>${meta}</dl>` : ""}</main>`;
  // Viewers read the heading and the case titles; the metadata and notes are there to pause on.
  const text = [heading, lede, ...(input.kind === "end" ? input.cases.map((c) => c.title) : [])].join(" ");
  const words = text.split(/\s+/).filter(Boolean).length;
  const [min, max] = input.kind === "title" ? [3000, 6000] : [4000, 10000];
  return { html, holdMs: Math.min(max, Math.max(min, holdMs(words))) };
}
