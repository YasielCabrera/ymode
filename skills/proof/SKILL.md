---
name: proof
description: "Show reviewers that finished work runs, case by case, without testing by hand: a step-by-step video with labels, arrows, highlights, and verdicts for cases a viewer must watch, and Markdown tables built from real output for numbers, test results, and API responses. Covers web UIs, CLIs, APIs, and mobile apps. Use for /proof, or when the user asks for proof, evidence, or a demo video that the work is done."
---

# Proof

Show people that the work is done. The output is a video of the real app for each case a viewer must watch, Markdown evidence in the reply for each case whose proof is text or numbers, and a list of what neither covers. This is evidence for a reviewer, not your own check: run the project's tests and verification as usual, then build the proof. Make a proof only when the user asks for one.

The scripts live in `<skill dir>/scripts` and run with Node 22.18 or later, or Bun. They need `ffmpeg`. Run `node <skill dir>/scripts/proof-cli.ts doctor --cwd <project>` first; it reports ffmpeg, the Playwright copy it will use, the browser, and the terminal recorder.

## 1. List the cases

Take the cases from whatever described the work: the user's prompt, an issue, a ticket, a spec, the diff, and the tests the change added. Include the main path, each edge case and failure state the change handles, and the regression a fix prevents. Name each case by the behavior a viewer should see, such as "Back returns to the filtered list", not by the code that does it.

Give every case a status:

- `camera`: shown in a video or as Markdown evidence. This is the default.
- `tests`: covered only by automated tests, because real input cannot stage it, such as a race, a clock change, or an outage. Say why and which test covers it.
- `none`: not covered. Say why.

Never drop a case. The reply lists all of them, so a reviewer sees the gaps.

## 2. Choose video or Markdown

Choose for each `camera` case. Record it when the viewer needs to see something happen: a UI responding to clicks, a page changing state, a prompt, a progress display, or terminal output whose layout or color is the change. Show it as Markdown in the reply when the proof is text or numbers: timings and before/after comparisons, test results, counts, limits such as "accepts 200, refuses 201", API responses, query rows, and log lines. A table reads faster than a replay, can be copied, and needs no pacing.

Never record a terminal video only to replay results. When no case needs a video, record none. When only one feature area needs a video, record only that one.

Markdown evidence follows the same rules as the video:

- Run the command for real during the proof, and build each table or excerpt from its output. Say when a number replays an earlier measurement instead of a fresh run.
- Give each case a ✓ or ✗ from a check against that output, not from expectation.
- Show the command, so a reviewer can rerun it.
- Keep only the rows and lines that prove the case. Put comparisons in a table with the unit in the header.

## 3. Pick the driver

When every `camera` case is Markdown, skip this step and steps 5 and 6.

| Change | Read |
| --- | --- |
| Web UI | [web](references/web.md) |
| A CLI whose interaction or on-screen output is the change | [cli](references/cli.md) |
| iOS or Android app, desktop app, or a recording made by another tool | [mobile and other recordings](references/mobile.md) |

Before you use a tool that is already available, check that it fits. A driver fits when it:

1. sends real input: mouse, keyboard, or touch events, not JavaScript that sets state;
2. keeps the overlay on screen across navigation, or lets you draw it again;
3. records every case in one run without a time limit per step;
4. leaves a video file.

The project's own Playwright fits. For browser and device tools a host provides, see the [host guide](references/hosts.md). When nothing fits, `proof-cli.ts setup` installs Playwright and xterm.js into the skill's `scripts` folder, never into the project; add `--browser` when no Chromium can launch.

## 4. Stage the app

Use the project's `verify-<app>` skill when it has one, for launch, data, and cleanup. Run on an isolated copy: its own ports, copied or seeded data, never the user's live stack, production, or a shared service. Markdown cases need the same isolation. Seed exactly the data each case needs, with no real people's names, emails, or secrets on screen. Load each page once before recording so the video does not show first-compile waits.

## 5. Record

Record only the video cases; leave Markdown cases out of the scene script. Write one scene script per video and keep it in the output folder, so the proof can be rerun after a fix. The driver references show the API.

- **Real input only.** Click, type, and press keys through the driver. Page JavaScript only draws the overlay; it never sets app state or calls a test-only endpoint while recording. The on-screen cursor moves only on real input events, so a click without a cursor shows that something else changed the page.
- **Verdicts come from checks.** A verdict badge shows the result of a check against the running app or the real command output. A failing check shows ✗ in the video and on the end card. Report it as a finding at the top of your reply; never re-record until a flaky check happens to pass.
- **Point before you act.** Put an arrow on each control before the click, highlight the result after it, and keep each label to a few plain words. The case bar shows the case title.
- **Pace for reading.** The helpers hold each frame for one second per three new words. Add a hold when a result needs a longer look. Long waits are cut and marked.
- **Keep it short.** Aim for 10 to 30 seconds per case and under 3 minutes in total. When a proof runs longer, split it into one video per feature area. Keep each file under 50 MiB.
- **Open on the first case.** The video starts on the app and ends on a summary card that lists its cases and the `tests` and `none` cases. Add an opening title card only when the user asks for one.

Put the output in a temporary folder outside the project, such as the host's scratchpad directory. Do not commit videos unless the user asks.

## 6. Check the video

Read `summary.json`. `ok` is false when any check failed; `failedChecks` names each one by case. Then look at `sheet.png`, 24 frames spread over the whole video, and at each case still (`case-01.png`, and so on). Check that every label is readable and covers nothing it describes, rings sit on the right element, verdicts match what the frame shows, no spinner or blank page sits in a case, and no secret or personal data is on screen. Fix the script and record again; a rerun is cheap.

## 7. Deliver

Reply with:

1. One sentence on what the proof shows, and any failed check, first.
2. Each video, embedded the way the [host guide](references/hosts.md#show-the-video) says, followed by a numbered list of its cases, each with its start time (`chapters[].start` in `summary.json`).
3. The Markdown cases, each with its verdict, the command, and its table or excerpt.
4. The cases with status `tests` or `none`, each with its reason.
5. The command that reruns the proof, and the output folder's path, noting that it is temporary.

Add the proof to a pull request only when the user asks, as the [host guide](references/hosts.md#pull-requests) says. Stop every process you started, by the port or process ID you recorded, not by name. Keep the output folder.
