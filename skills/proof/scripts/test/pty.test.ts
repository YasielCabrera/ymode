import { expect, test } from "bun:test";
import { capture, stripAnsi } from "../pty.ts";

test("capture runs in a terminal of the requested size and keeps the exit code", async () => {
  const got = await capture('printf "\\033[32mok\\033[0m\\n"; tput cols; exit 3', "/", 77, 20, {});
  expect(got.exit).toBe(3);
  expect(got.output).toBe("ok\n77\n");
  expect(got.chunks.length).toBeGreaterThan(0);
  expect(got.chunks[0][1].startsWith("^D")).toBe(false);
});

test("stripAnsi removes color and cursor codes", () => {
  expect(stripAnsi("\x1b[31merror:\x1b[0m x\r\n\x1b[2K\x1b]0;title\x07done")).toBe("error: x\ndone");
});
