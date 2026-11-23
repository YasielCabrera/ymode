---
name: ui-exploration
description: "Design-only UI exploration. Builds 3-4 clickable, responsive HTML mockups that match the target app's design system and researched UX patterns, without changing app code. Use for /ui-exploration, or when the user asks for UI mockups, UI proposals, UI design options or variants, HTML renders of a screen, or UI explorations."
---

# UI exploration

Show the user how a UI would look and behave before anyone builds it. Each proposal is a clickable HTML mockup that looks like the app it is for. Aim for the best experience for the people who will use the screen. Do not change the app's code.

Keep everything for one exploration in one folder, as the [host guide](references/hosts.md#files) says, with a `notes.md` beside the mockups. When the user refers to earlier variants, find that folder in the conversation, read its `notes.md`, and continue its lettering. If the folder is gone, say so and rebuild from the conversation.

## 1. Study the app

Read the app before you draw. Find and note in `notes.md`, with file paths:

- Tokens: colors for light and dark, fonts, text sizes, spacing, radius, shadows. Look in the theme CSS, the Tailwind config, or the design-system package.
- The shell around the screen: header, sidebars, navigation, page padding.
- The components the screen uses, such as buttons, inputs, tabs, tables, badges and cards, with their real sizes and states.
- The icons, as SVG paths copied from the app's icon set.
- The real shape of the data the screen receives, from API types or fixtures.

Write the tokens as plain CSS variables. Each file must work offline, so load no Tailwind, fonts, or libraries from a URL. Name the app's font first in the font stack, or embed its font file from the repo as a data URI. Match a screenshot when the user gives one. Build the shell and shared styles once and reuse them in every variant, so variants differ only in the design being proposed.

## 2. Research the pattern

Name the pattern the screen uses, then follow the [research steps](references/ux-checklist.md#research). The app's own conventions win over outside advice.

## 3. Mock the data

All data is fake and inline in the file. Make no network calls. Match the real data shape and use the same data in every variant, so differences come only from the design. Include the hard cases: long names and paths, many items, an empty list, an error or failing state, and a loading state where the screen has one. Show only data the app has. When a design needs data the app lacks, tag it in the mockup as "needs new data" and list it in the reply.

## 4. Build the variants

Make 3-4 variants unless the user asks for a specific number. Each one changes the layout, grouping, or flow. Colors stay the app's. Letter them and keep the letters across rounds: A-D first, then E, F, and so on.

- Interaction: every control the user would click works. That includes tabs, navigation, drawers, modals, menus, dropdowns with search, filters, collapsible sections, copy buttons, row selection, and the light and dark toggle. When an action cannot be mocked, show its result, such as a toast or a changed row.
- Responsive by default, unless the user asks for one size: each variant must work at 390, 820, and 1280px.
- Style rules: apply every rule the user has given in this conversation or recorded in `notes.md`, such as "no vertical dividers", to every variant.

### Mockup file

Build every file from this project's look and data. Do not reuse markup, sample content, or a mockup from another project.

- One self-contained HTML file, with CSS, JavaScript, and SVG inline.
- The app window is one element. Scope the app's tokens to this element so they cannot replace the host's theme variables. Give it a fixed pixel height and `container-type: inline-size`, and lay out with container queries so the layout follows the window's width.
- Drawers, modals, menus, and toasts open inside the app window, so they move and scale with it.
- Above the window, a small control bar has a width switch (Fit, Small 390px, Medium 820px, Large 1280px) and a light and dark toggle. The window starts at Fit and follows `prefers-color-scheme` until the toggle overrides it. When the chosen width is wider than the frame, shrink the window with CSS `zoom`, which also shrinks the page height. `transform: scale` leaves the full-size layout box behind.
- Reset `button` and `input` styles inside `:where()`, so the app's component classes keep their colors and fonts.

## 5. Check before showing

Check every variant as the [host guide](references/hosts.md) says, at the three widths and in both themes, and exercise each interaction. Run the [checklist](references/ux-checklist.md#before-showing). Fix what fails before you show anything. Say in the reply which checks you could not run.

## 6. Show

Show the mockups as the [host guide](references/hosts.md) says. Then reply with:

1. A table with one row per variant: name, idea, best for, downside, and the researched pattern it follows.
2. Data the designs need that the app lacks.
3. The folder path, noting that it is temporary when it is. When the user plans more rounds, offer to move the folder somewhere durable.

Do not repeat in prose what the table and mockups already show.

## 7. Iterate

When the user picks parts of variants ("the cards from A, the agent tabs from C"), make 2-3 new variants that combine them in different arrangements, unless they ask for one or another number. Record their picks and style rules in `notes.md` and apply them in every later round. When asked how a variant looks at other sizes, show that variant at each size.

## Hand off

When the user asks to implement a variant, the exploration ends. Implement it as a normal coding task with the app's real components. Report every place the build differs from the mockup and why.
