// A small CLI for the proof e2e: colors, a spinner redrawn with \r, and an error path.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const store = process.env.ERRANDS_FILE ?? "/tmp/errands.json";
const items: string[] = existsSync(store) ? JSON.parse(readFileSync(store, "utf8")) : [];
const [command, ...args] = process.argv.slice(2);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

if (command === "add") {
  const title = args.join(" ").trim();
  if (!title) {
    console.error("\x1b[31merror:\x1b[0m give the errand a title");
    process.exit(2);
  }
  for (const frame of ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧"]) {
    process.stdout.write(`\r${frame} saving`);
    await sleep(120);
  }
  items.unshift(title);
  writeFileSync(store, JSON.stringify(items));
  process.stdout.write(`\r\x1b[32m✔\x1b[0m added "${title}" (${items.length} total)\n`);
} else if (command === "list") {
  if (items.length === 0) console.log("\x1b[2mno errands yet\x1b[0m");
  items.forEach((t, i) => console.log(`${String(i + 1).padStart(2)}. ${t}`));
} else {
  console.error("usage: errands add TITLE | errands list");
  process.exit(64);
}
