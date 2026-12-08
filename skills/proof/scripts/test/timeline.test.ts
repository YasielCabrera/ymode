import { describe, expect, test } from "bun:test";
import { cardHtml, caseMark, chapterMetadata, holdMs, keepRanges, mapTime } from "../timeline.ts";

describe("holdMs", () => {
  test("gives one second per three words with a 1.5 s floor", () => {
    expect(holdMs(0)).toBe(1500);
    expect(holdMs(9)).toBe(3000);
    expect(holdMs(10)).toBe(3334);
  });
});

describe("cuts", () => {
  const cuts = [{ start: 2, end: 4 }, { start: 3, end: 5 }, { start: 9, end: 12 }];
  test("keepRanges merges overlapping cuts and clamps to the duration", () => {
    expect(keepRanges(10, cuts)).toEqual([[0, 2], [5, 9]]);
    expect(keepRanges(10, [])).toEqual([[0, 10]]);
  });
  test("mapTime moves a moment back by the cut time before it", () => {
    expect(mapTime(1, [{ start: 2, end: 4 }])).toBe(1);
    expect(mapTime(3, [{ start: 2, end: 4 }])).toBe(2);
    expect(mapTime(6, [{ start: 2, end: 4 }])).toBe(4);
  });
});

test("chapterMetadata escapes ffmetadata specials", () => {
  const meta = chapterMetadata("a=b", [{ title: "x;y#z", start: 1.5, end: 3 }]);
  expect(meta).toContain("title=a\\=b");
  expect(meta).toContain("START=1500\nEND=3000\ntitle=x\\;y\\#z");
});

describe("cards", () => {
  const cases = [
    { title: "Shown", status: "camera" as const },
    { title: "Broke", status: "camera" as const, failed: ["Saved"] },
    { title: "Unit only", status: "tests" as const, why: "needs two sessions" },
    { title: "Skipped", status: "none" as const },
  ];
  test("the end card marks each case by how it was covered", () => {
    expect(cases.map((c) => caseMark(c).icon)).toEqual(["✓", "✗", "◐", "—"]);
    expect(caseMark(cases[3]).note).toBe("Not covered: reason not given");
    const end = cardHtml({ kind: "end", title: "T", meta: [], cases });
    expect(end.html).toContain("Failed on camera: Saved");
    expect(end.holdMs).toBeGreaterThanOrEqual(4000);
    expect(end.holdMs).toBeLessThanOrEqual(10000);
  });
  test("the title card escapes HTML and stays between 3 and 6 seconds", () => {
    const title = cardHtml({ kind: "title", title: "<b>x</b>", meta: [["Source", "a & b"]], cases });
    expect(title.html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(title.html).toContain("a &amp; b");
    expect(title.holdMs).toBeGreaterThanOrEqual(3000);
    expect(title.holdMs).toBeLessThanOrEqual(6000);
  });
});
