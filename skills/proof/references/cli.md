# CLI proof

Record a terminal only for cases a viewer must watch, as step 2 of the skill decides. Results that are text or numbers go in the reply as Markdown.

The CLI recorder runs each command for real in a pseudo-terminal, keeps every output chunk with its time, and replays the output in a terminal drawn in the browser. It then highlights lines in the output and records the replay. Typing the command is animated; everything after it is the command's real output at its real speed. Gaps longer than 1.2 s are shortened, and the video says so on screen.

```bash
node <skill dir>/scripts/proof-cli.ts cli <out>/scenes.json --out <out>
```

It prints the same summary as the web recorder, plus `highlightsNotFound`, which lists every highlight pattern that matched no line. `ok` is false when a check failed or a highlight found nothing.

## Scenes file

```json
{
  "title": "errands CLI: add, list, and reject empty titles",
  "cwd": ".",
  "cols": 88,
  "rows": 22,
  "env": { "ERRANDS_FILE": "/tmp/proof-errands.json" },
  "cases": [
    {
      "title": "Adding an errand saves it and reports the total",
      "status": "camera",
      "steps": [
        {
          "run": "node errands-cli.ts add Buy stamps",
          "expect": { "exit": 0, "match": "added \"Buy stamps\" \\(1 total\\)", "label": "Saved, 1 total" },
          "highlight": [{ "match": "added \"Buy stamps\".*", "label": "Confirms the title and the total" }],
          "note": "Optional caption for context the output cannot show"
        }
      ]
    },
    { "title": "Two shells adding at once", "status": "none", "why": "the store has no locking yet" }
  ]
}
```

- `"titleCard": true` and `"source"` add an opening card; leave them out unless the user asks for one.
- `cwd` is relative to the scenes file. Commands run with `sh -c` in that folder, so pipes, `&&`, `$?`, and `$VARS` work.
- `env` values are passed as written, without shell expansion. Use absolute paths.
- `expect.exit` and `expect.match` (a regular expression over the output with colors removed) decide the verdict. Leave out `expect` for a setup step.
- `highlight[].match` is a regular expression tested against each visible line. The last matching line gets the ring.
- Each case starts on a cleared screen. Put the setup a case needs, such as a reset or a seed, in its first step, so a viewer sees where the state came from. Mark setup steps `"fast": true` to print the command and its output at once instead of typing it.
- Keep `cols` near 88 so the text stays readable at chat size; the font grows to fill the frame.

## APIs and backends

Show a service's results as Markdown in the reply: the command a reviewer would run, such as a `curl` request piped to `jq`, then the fields that prove the case and the resulting row, log line, or queue message. Record a terminal only when watching the exchange is the point, such as a streaming response. Then highlight the fields that prove the case, and let `expect` match them. Either way, start the service first on its own port and data, and leave its startup out of the proof.

## Limits

- Steps cannot answer prompts while they run. Pass input with flags or a pipe (`printf 'y\n' | tool init`).
- Full-screen terminal apps replay, but a step that never exits hangs the recording. Wrap it in `timeout`.
- The pseudo-terminal comes from the `script` command on macOS and Linux. Windows needs WSL.
