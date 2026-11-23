# Showing mockups

## Files

Put each exploration in its own folder in a temporary location outside the project: the host's scratchpad directory when it names one, otherwise a new directory under the operating system's temp directory. Use another place only when the user names one. Name the files `a-<slug>.html`, `b-<slug>.html`, and so on, with `notes.md` beside them. Give paths as absolute paths.

## Vetra Code and T3 Code

Use this path when the tools the session lists include names ending in `html_preview` and `html_render`. Match by that suffix. The MCP server prefix varies by host and provider, for example `mcp__vetra-code__` in Vetra Code and `mcp__t3-code__` in T3 Code. Do not decide from environment variables or guesses.

1. Call `html_preview` with the absolute `path` at `width` 390, 820, and 1280 in `appearance` light, then at 820 in dark. The appearance drives the mockup's `prefers-color-scheme`. It returns a screenshot, `contentHeight`, and console output. Fix console errors along with layout problems.
2. A preview is a still image, so it cannot click. To exercise interactions, copy the variant to a scratch file. Add a script that clicks and types through each control, checks the result, and logs one line of failures and a pass count. Preview that copy and read the console output. Never ship the script in the variant.
3. Preview the variant once more at the default width, 728, and keep its `contentHeight`.
4. Call `html_render` once per variant with `path`, a `title` such as `A · Refined split`, and `height` set to that `contentHeight`. The height must stay at or under 2000px.

The render frame is as wide as the reply: 728px on desktop and about 360px on phones. Its rules:

- Leave `html` and `body` without a background, side padding, or banner title. The app window is the only box with its own background.
- Do not use `vh` units or `height: 100%` on `html` or `body`.
- Outside the app window, such as the control bar, use the host's theme variables (`--foreground`, `--muted-foreground`, `--border`, `--secondary`) with fallbacks.

## Claude Code, Codex, Cursor, and other hosts

1. Check each variant with a browser tool the session already has: Cursor's built-in browser, the UI driver in the [platform guide](../../ymode/references/platforms.md#verification-drivers), or Playwright when the project already installs it. Load the `file://` URL at 390, 820, and 1280px, take screenshots, and click through. Do not install a browser just for this. When no browser tool exists, review the HTML by reading it.
2. Open every variant in the user's default browser: `open <file>` on macOS, `xdg-open <file>` on Linux, `start "" <file>` on Windows. Over SSH or with no display, skip this step.
3. List the absolute path of each file in the reply.

Do not publish mockups to an outside service, such as hosted artifacts, gists, or deploy previews, unless the user asks.
