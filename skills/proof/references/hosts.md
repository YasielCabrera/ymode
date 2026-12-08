# Hosts

The recorder scripts work the same in every host. This guide covers what differs: tools a host already provides, how to show the video, and pull requests.

## Show the video

- **Vetra Code and T3 Code:** embed it as a Markdown image whose alt text is "Proof: <title>" and whose target is the absolute path of `proof.mp4`. The reply renders a player.
- **Claude Code, Codex, Cursor, and other hosts:** give the absolute path of `proof.mp4`, and open it with `open <file>` on macOS, `xdg-open <file>` on Linux, or `start "" <file>` on Windows when a display is available. Over SSH, give the path only.

In every host, list the case stills (`case-01.png`, and so on) after the video when the host renders images, so a reader can skim without playing it.

## Browser tools a host provides

Use these only when the project has no Playwright and the tool passes the fit check in the skill. Match tools by name suffix, because the server prefix differs between hosts, for example `mcp__vetra-code__` and `mcp__t3-code__`.

**Vetra Code and T3 Code preview tools** (`preview_open`, `preview_act`, `preview_evaluate`, `preview_wait_for`, `preview_recording_start`, `preview_recording_stop`):

1. Open the app, then load each page once before recording.
2. Inject the overlay: `preview_evaluate` with the contents of `<skill dir>/scripts/overlay.js`. Inject it again after every navigation.
3. Start recording, and note the time.
4. Act only with `preview_act` (click, type, press). Draw with short `preview_evaluate` calls, such as `__proof.arrow("<css selector>", "Pick #3")`, `__proof.highlight(...)`, `__proof.verdict(true, "Saved")`, and `__proof.clear()`. Take verdicts from `preview_wait_for` or a `preview_snapshot` you read, not from expectation. Each evaluate call times out after 15 s, so keep waits out of it and pace with `preview_wait_for`.
5. Write down each case's start and end time, then stop recording. The stop result gives the mp4 path.
6. Run `annotate` on that mp4 with a timeline that has `scenes` and no `marks`. It adds the case bar, chapters, and end card. Do not call `__proof.bar` yourself on this path, or the bar shows twice.

**Cursor's browser and other browser tools:** use them when they send real input and can record video; follow the same steps. When a tool cannot record video, it does not fit.

## Devices

When the host has device tools, such as Vetra Code's `device_open` and the `agent-device` command it returns, use them to drive and record the simulator, then run `annotate`. Otherwise use the commands in [mobile](mobile.md#record).

## Pull requests

Add proof to a pull request only when the user asks. GitHub accepts videos in a PR description only through its web editor, and the `gh` CLI cannot upload them. When asked:

1. Write the PR text: one line on what the proof shows, each video's case list with start times, the Markdown evidence, and the `tests` and `none` cases with their reasons.
2. Give the user the `proof.mp4` path to drag into the description, where GitHub turns it into a player.
3. Do not push videos to the repository or to another branch unless the user asks for that specifically.
