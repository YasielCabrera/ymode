# UI guide

Use this guide for UI work in app code: components, motion, gestures, forms, and states. Mockups before code stay with [ui-exploration](../../ui-exploration/SKILL.md).

The ymode installer also installs Emil Kowalski's skills, pinned to one upstream commit. This guide names the skill to load for each case. Load it for its rules rather than restating them from memory.

ymode's [execution policy](execution-policy.md) and the user's request outrank a loaded skill's workflow:

- Scope a skill to the component or route the task changed, not every route in the app.
- Where a skill says to stop and wait, or to leave a toggle running, list its findings in the handoff and continue.
- Treat what a skill adds to check the change as task scaffolding: fixtures, toggles, test harnesses, new dev dependencies, and recordings. Remove it before the handoff unless the user asked to keep it, and never commit it unasked.

## When sources disagree

1. The app's design system, its existing components, and the user's style rules.
2. Emil's skills, for motion, gestures, and how a component feels.
3. The [UX checklist](../../ui-exploration/references/ux-checklist.md), for states, forms, accessibility, and layout.

## Build

| Case | Skill |
| --- | --- |
| One animation or transition on the web | `animate` |
| Several elements move together: staggers, entrances, view swaps, a list closing a gap | `choreograph` |
| The finger drives it: drag, swipe, sheets, snap points | `gestures` |
| Any of the above in React Native or Expo | `animate-expo` |
| Press, hover, popover, and tooltip polish, and the reasons behind Emil's rules | `emil-design-eng` |
| Springs, materials, and fluid motion from Apple's design principles | `apple-design` |
| The user can't name the effect they want | `animation-vocabulary` |
| Toasts built on Sonner | `ask-sonner` |
| A web app used on a phone: sticky hover, 100vh, zooming inputs, safe areas | `mobile-native` |
| Native Swift code | `write-swift` |

## Check before the handoff

Run the checks that match the change, on the changed component or route. They belong in the verify step of Feature, and Bug fix uses the same skill to reproduce and diagnose a UI bug. Invoke `break-ui` as `<component> + fix` so it repairs what it finds, and list the breaks it leaves under "Decisions for you" in the handoff.

For forms and states, apply the [UX checklist](../../ui-exploration/references/ux-checklist.md#before-showing) items under "Before showing".

| The change or the bug | Skill |
| --- | --- |
| Shows user data: names, counts, lists, labels | `break-ui` |
| Opens, closes, or animates | `interrupt-ui` |
| Content jumps while loading or after a click | `fix-layout-shift` |
| Frames drop | `animation-performance` |

## Run by the user

Their author made these skills run only when the user types their command. Some hosts still list them to the agent, so don't load them yourself. Name the command at the step where it helps, and never claim it ran.

Don't wait for `pick-ui-library`. Use a library the project already depends on when one fits. Otherwise choose one, proceed, and name the choice and the command in the handoff so the user can run it before merging.

| When | Skill |
| --- | --- |
| The task needs a dependency such as a dialog, toast, drawer, or command menu | `pick-ui-library` |
| The diff adds or changes motion | `review-animations` |

## On request

Run these whole-app audits only when the user asks: `find-animation-opportunities` proposes motion and rejects what should stay still, `improve-animations` writes prioritized plans for existing motion, and `remove-animations` removes motion the app doesn't need.

## Not routed

ymode covers these elsewhere, so don't suggest them: `prototype` (the Prototype playbook and ui-exploration), `learn-taste` (reflect, and the style rules in an exploration's `notes.md`), and `ask-emil` (this guide).

## Names and availability

Claude Code and Codex list the skills with an `emil:` prefix, such as `emil:animate`; a skills-only install can list them as plain `animate`. Use the name the host lists. When a skill is missing, follow the app's conventions and the UX checklist, say which skill was missing, and suggest re-running ymode's `install.sh`. Don't fetch it yourself.
