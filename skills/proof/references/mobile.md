# Mobile apps and other recordings

When the overlay cannot run inside the app, record the screen with whatever tool fits, then draw the annotations onto the finished video. The same path works for desktop apps and for a video another tool already recorded, such as a host's browser recorder.

```bash
node <skill dir>/scripts/proof-cli.ts annotate <raw video> <out>/timeline.json --out <out>
```

## Record

Use the host's device tools when the session has them ([host guide](hosts.md#devices)). Otherwise:

| Platform | Record | Drive |
| --- | --- | --- |
| iOS Simulator | `xcrun simctl io <device> recordVideo --codec=h264 <file>.mp4`, stopped with SIGINT | The project's UI test tool: Maestro, Detox, or XCUITest |
| Android emulator or device | `adb shell screenrecord /sdcard/proof.mp4` (3-minute limit), then `adb pull`; or `scrcpy --record <file>.mp4` | Maestro, Detox, Espresso, or UI Automator |
| Desktop app | The operating system's screen recorder, or `ffmpeg` with the platform's screen capture device | The app's UI test tool |

Drive the app with real taps and typing from the test tool, not by changing app state behind the screen. Write down the time of each step relative to the start of the recording; most test tools log timestamps you can subtract. Take verdicts from the test tool's assertions or from a screenshot you checked, never from what you expect the screen to show.

## Timeline file

```json
{
  "title": "Checkout keeps the cart after sign-in",
  "cases": [
    { "title": "Signing in mid-checkout keeps the cart", "status": "camera" },
    { "title": "An expired card is declined", "status": "tests", "why": "the sandbox has no expired card; CardFlowTests covers it" }
  ],
  "scenes": [{ "case": "Signing in mid-checkout keeps the cart", "start": 1.2, "end": 14.8 }],
  "marks": [
    { "at": 2.0, "until": 4.5, "arrow": { "x": 120, "y": 1600, "width": 900, "height": 140 }, "label": "Sign in from checkout" },
    { "at": 9.0, "until": 14.8, "highlight": { "x": 60, "y": 400, "width": 1050, "height": 320 }, "label": "Cart still has 3 items" },
    { "at": 9.5, "until": 14.8, "verdict": true, "label": "Cart kept" }
  ],
  "cuts": [{ "start": 5.0, "end": 8.2 }]
}
```

- Times are seconds in the raw video. Coordinates are pixels in the raw video. A simulator screenshot in points must be multiplied by the screen scale, such as 3 on most iPhones.
- `"titleCard": true` and `"source"` add an opening card; leave them out unless the user asks for one.
- `scenes` sets the case bar and the chapters. `marks` draws a `highlight`, an `arrow`, a `verdict`, or a `note`, each with an optional `label`. `cuts` removes waits.
- Large videos are scaled so the longer side is 1280 pixels; give coordinates in the original size anyway.
