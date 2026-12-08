// Runs a command in a pseudo-terminal and keeps each output chunk with its time.
import { spawn } from "node:child_process";

export interface Captured {
  chunks: Array<[number, string]>;
  exit: number;
  output: string;
}

export const stripAnsi = (s: string) => s.replace(/\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b[@-Z\\-_]/g, "").replace(/\r/g, "");

// Run one command in a pseudo-terminal through `script`, keeping each output chunk's time.
export function capture(command: string, cwd: string, cols: number, rows: number, env: Record<string, string>): Promise<Captured> {
  const sized = `stty cols ${cols} rows ${rows} 2>/dev/null; ${command}`;
  const argv = process.platform === "darwin" ? ["-q", "/dev/null", "/bin/sh", "-c", sized] : ["-qefc", sized, "/dev/null"];
  return new Promise((done, fail) => {
    const start = Date.now();
    const child = spawn("script", argv, {
      cwd,
      env: { ...process.env, TERM: "xterm-256color", COLUMNS: String(cols), LINES: String(rows), FORCE_COLOR: "1", ...env },
      // BSD script fails on a piped stdin; with /dev/null it echoes the EOF it reads as "^D\b\b", stripped below.
      stdio: ["ignore", "pipe", "pipe"],
    });
    const chunks: Array<[number, string]> = [];
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (data: string) => chunks.push([(Date.now() - start) / 1000, data]));
    child.stderr.on("data", (data: Buffer) => chunks.push([(Date.now() - start) / 1000, data.toString("utf8")]));
    child.on("error", fail);
    child.on("close", (code) => {
      if (chunks[0]?.[1].startsWith("^D\b\b")) chunks[0][1] = chunks[0][1].slice(4);
      done({ chunks, exit: code ?? 1, output: stripAnsi(chunks.map((c) => c[1]).join("")) });
    });
  });
}
