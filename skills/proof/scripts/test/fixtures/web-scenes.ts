// Example scene script: what an agent writes for a web proof.
import { tmpdir } from "node:os";
import { join } from "node:path";
import { web, type ProofCase } from "../../proof.ts";

const out = process.argv[2] ?? join(tmpdir(), "proof-web");
const url = `file://${join(import.meta.dirname, "app.html")}?filter=home`;
const cases: ProofCase[] = [
  { title: "Adding an errand puts it at the top of the list", status: "camera" },
  { title: "An empty title is rejected with a message", status: "camera" },
  { title: "Back from an errand returns to the filtered list", status: "camera" },
  { title: "Two tabs adding at the same moment", status: "tests", why: "needs two live sessions; covered by store.test.ts" },
];

const rec = await web({ out, title: "Errands: add, validate, and return", cases });
const { page } = rec;
await rec.idle(() => page.goto(url));

await rec.case(cases[0].title);
await rec.type(page.getByLabel("Title"), "Buy stamps", "Type a new errand");
await rec.click(page.getByRole("button", { name: "Add" }), "Add it");
await rec.idle(() => page.getByRole("link", { name: /Buy stamps/ }).waitFor());
await rec.highlight(page.getByRole("listitem").first(), "New errand, first in the list");
await rec.expect("Added at the top", async () => (await page.getByRole("listitem").first().textContent())?.includes("Buy stamps") ?? false);

await rec.case(cases[1].title);
await rec.click(page.getByRole("button", { name: "Add" }), "Add with the title empty");
await rec.highlight(page.getByRole("alert"), "The form explains what is missing");
await rec.expect("Nothing added, message shown", async () => (await page.getByRole("alert").textContent()) === "Give the errand a title.");

await rec.case(cases[2].title);
await rec.highlight(page.getByRole("link", { name: "Home", exact: true }), "The list is filtered to Home");
await rec.hold();
await rec.clear();
await rec.click(page.getByRole("link", { name: /Water the plants/ }), "Open an errand");
await rec.click(page.getByRole("link", { name: /Back to the list/ }), "Go back");
await rec.highlight(page.getByRole("link", { name: "Home", exact: true }), "Still filtered to Home");
await rec.expect("Back keeps the filter", async () => page.url().endsWith("?filter=home"));

console.log(JSON.stringify(await rec.finish(), null, 2));
