---
name: proof
description: "Record a step-by-step video that shows finished work running, so reviewers see it work without testing by hand. Each case and edge case is on camera, with labels, arrows, highlights, and verdicts from real checks. Covers web UIs, CLIs, APIs, and mobile apps. Use for /proof, or when the user asks for proof, evidence, or a demo video that the work is done."
---

# Proof

Show people that the work is done. The output is a video of the real app running each case, with on-screen labels that point at what changed, plus a list of what the video does not cover. This is evidence for a reviewer, not your own check: run the project's tests and verification as usual, then record. Make a proof only when the user asks for one.

The scripts live in `<skill dir>/scripts` and run with Node 22.18 or later, or Bun. They need `ffmpeg`. Run `node <skill dir>/scripts/proof-cli.ts doctor --cwd <project>` first; it reports ffmpeg, the Playwright copy it will use, the browser, and the terminal recorder.

## 1. List the cases

Take the cases from whatever described the work: the user's prompt, an issue, a ticket, a spec, the diff, and the tests the change added. Include the main path, each edge case and failure state the change handles, and the regression a fix prevents. Name each case by the behavior a viewer should see, such as "Back returns to the filtered list", not by the code that does it.

Give every case a status:

- `camera`: shown in the video. This is the default.
- `tests`: covered only by automated tests, because real input cannot stage it, such as a race, a clock change, or an outage. Say why and which test covers it.
- `none`: not covered. Say why.

Never drop a case. The end card lists all of them, so a reviewer sees the gaps.

## 2. Pick the driver

| Change | Read |
| --- | --- |
| Web UI | [web](references/web.md) |
| CLI, API, backend, or anything shown through a terminal | [cli](references/cli.md) |
| iOS or Android app, desktop app, or a recording made by another tool | [mobile and other recordings](references/mobile.md) |

Before you use a tool that is already available, check that it fits. A driver fits when it:

1. sends real input: mouse, keyboard, or touch events, not JavaScript that sets state;
2. keeps the overlay on screen across navigation, or lets you draw it again;
3. records every case in one run without a time limit per step;
4. leaves a video file.

The project's own Playwright fits. For browser and device tools a host provides, see the [host guide](references/hosts.md). When nothing fits, `proof-cli.ts setup` installs Playwright and xterm.js into the skill's `scripts` folder, never into the project; add `--browser` when no Chromium can launch.

## 3. Stage the app

Use the project's `verify-<app>` skill when it has one, for launch, data, and cleanup. Run on an isolated copy: its own ports, copied or seeded data, never the user's live stack, production, or a shared service. Seed exactly the data each case needs, with no real people's names, emails, or secrets on screen. Load each page once before recording so the video does not show first-compile waits.

## 4. Record

Write one scene script per proof and keep it in the output folder, so the proof can be rerun after a fix. The driver references show the API.

- **Real input only.** Click, type, and press keys through the driver. Page JavaScript only draws the overlay; it never sets app state or calls a test-only endpoint while recording. The on-screen cursor moves only on real input events, so a click without a cursor shows that something else changed the page.
- **Verdicts come from checks.** A verdict badge shows the result of a check against the running app or the real command output. A failing check shows ✗ in the video and on the end card. Report it as a finding at the top of your reply; never re-record until a flaky check happens to pass.
- **Point before you act.** Put an arrow on each control before the click, highlight the result after it, and keep each label to a few plain words. The case bar shows the case title.
- **Pace for reading.** The helpers hold each frame for one second per three new words. Add a hold when a result needs a longer look. Long waits are cut and marked.
- **Keep it short.** Aim for 10 to 30 seconds per case and under 3 minutes in total. When a proof runs longer, split it into one video per feature area. Keep each file under 50 MiB.
- **Open on the first case.** The video starts on the app and ends on a summary card that lists every case. Add an opening title card only when the user asks for one.

Put the output in a temporary folder outside the project, such as the host's scratchpad directory. Do not commit videos unless the user asks.

## 5. Check the video

Read `summary.json`. `ok` is false when any check failed; `failedChecks` names each one by case. Then look at `sheet.png`, 24 frames spread over the whole video, and at each case still (`case-01.png`, and so on). Check that every label is readable and covers nothing it describes, rings sit on the right element, verdicts match what the frame shows, no spinner or blank page sits in a case, and no secret or personal data is on screen. Fix the script and record again; a rerun is cheap.

## 6. Deliver

Reply with:

1. One sentence on what the video proves, and any failed check, first.
2. The video, embedded the way the [host guide](references/hosts.md#show-the-video) says.
3. A numbered list of the cases on camera, each with its start time (`chapters[].start` in `summary.json`).
4. The cases not on camera, each with its reason.
5. The command that reruns the proof, and the output folder's path, noting that it is temporary.

Add the video to a pull request only when the user asks, as the [host guide](references/hosts.md#pull-requests) says. Stop every process you started, by the port or process ID you recorded, not by name. Keep the output folder.
