# Web proof

A scene script imports the recorder, opens the app, and walks through each `camera` case with real input. `rec.finish()` writes the video, one still per case, and `summary.json` to the output folder, and returns the summary.

The recorder uses the project's Playwright when the project has one (`playwright`, `@playwright/test`, or `playwright-core`), otherwise the skill's own copy. Set `PROOF_PLAYWRIGHT` to a module path to choose another. Run the script from the project root so that lookup finds the project's copy.

## Example

```ts
// <out>/scenes.ts — run with: node <out>/scenes.ts
import { web, type ProofCase } from "<skill dir>/scripts/proof.ts";

const cases: ProofCase[] = [
  { title: "Picking the Original marks the rest as Duplicate", status: "camera" },
  { title: "An empty group cannot be recorded", status: "camera" },
  { title: "A statement that joins mid-review", status: "tests", why: "needs a concurrent change; group-review.test.ts covers it" },
];

const rec = await web({
  out: "<out>",
  title: "Duplicate review: the Original decides the rest",
  cases,
  context: { baseURL: "http://localhost:3102" }, // plus storageState for a signed-in session
});
const { page } = rec;
await rec.idle(() => page.goto("/statements?group=42"));

await rec.case(cases[0].title);
await rec.click(page.getByRole("button", { name: "Original" }).nth(2), "Pick #3 as the Original");
await rec.highlight(page.getByRole("row").nth(1), "Became Duplicate");
await rec.expect("Every other statement is Duplicate", async () =>
  (await page.getByText("Duplicate", { exact: true }).count()) === 9);

await rec.case(cases[1].title);
// ...

console.log(JSON.stringify(await rec.finish(), null, 2));
```

## Recorder API

| Call | Does |
| --- | --- |
| `web({ out, title, cases, viewport?, context?, cwd?, titleCard?, source? })` | Launches Chromium with video recording and the overlay. The default viewport is 1280×720. `context` passes Playwright context options such as `baseURL` or `storageState`. `titleCard: true` adds an opening card with the title, `source`, and the code state; leave it off unless the user asks for one. |
| `rec.page` | The Playwright page. Use its locators. |
| `rec.case(title)` | Starts a `camera` case: clears the overlay, sets the case bar, and starts a chapter. |
| `rec.click(locator, label?)` | Draws an arrow with the label and holds it, then moves the real mouse there and clicks. |
| `rec.type(locator, text, label?)` | Clicks the field, clears it with select-all and Backspace, then types with the real keyboard. |
| `rec.press(key)` | Presses a key. |
| `rec.highlight(locator, label?)` | Rings the element and dims the rest of the page. Rings stack and share one dim layer. |
| `rec.arrow(locator, label)` | Points at an element without clicking it. |
| `rec.note(text \| null)` | Shows a caption above the case bar, for context the picture cannot show. |
| `rec.expect(label, check, timeoutMs?)` | Polls `check` until it returns true or times out, then shows ✓ or ✗ with the label. A ✗ is recorded on the end card. |
| `rec.hold(extraMs?)` | Waits long enough to read the words drawn since the last hold. |
| `rec.idle(work)` | Runs a wait, such as a page load. Waits over 1.5 s are cut from the video, and a caption says how long the cut wait was. |
| `rec.clear()` | Removes rings, arrows, labels, and the verdict. |
| `rec.finish()` | Closes the browser and assembles the video. Returns the summary: `ok`, `failedChecks`, `video`, `sheet`, and `chapters[]` with each case's `start` and `end` in seconds and its `still`. |

## Tips

- Use role and label locators (`getByRole`, `getByLabel`) and make them exact. A locator that matches several elements stops the script.
- When a click opens a new page, the recorder draws the case bar again after the load. Rings and arrows from before the navigation are gone, so draw them after it.
- For a signed-in app, save a session once with Playwright's `storageState` and pass it in `context`. Do not type real passwords on camera.
- If the app needs a wider screen, pass `viewport: { width: 1440, height: 900 }`. Keep 16:9 or 16:10 so the video fills a chat player.
- When the app has its own delay, such as a save spinner, wrap the wait in `rec.idle(() => page.getByText("Saved").waitFor())` so the dead time is cut.
- A static site with no dev server works over `file://`. When it needs HTTP, serve the folder with any static server, such as `python3 -m http.server <port> --bind 127.0.0.1`, and stop it afterwards by its process ID.
- A script that throws leaves no video. Fix the locator or the data and run it again.
