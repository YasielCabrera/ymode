# UX checklist

## Research

Before designing, name the pattern the screen uses, such as a list with a detail panel, a data table, a settings form, a dropdown with search, a wizard, a dashboard, or a command palette. Then:

1. Look at how the app already handles that pattern elsewhere, and reuse it.
2. When the session has web search, look up guidance for the pattern:
   - The [WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/) for widget behavior and keyboard support.
   - [Nielsen Norman Group](https://www.nngroup.com/articles/) for usability research.
   - The documentation of the design system the app builds on, such as Material, Apple's Human Interface Guidelines, Fluent, or Radix and shadcn/ui.
   - How well-known products of the same kind solve the same problem.

   Without web search, use what you know and say so in `notes.md`.
3. Write 3-6 findings in `notes.md`, each with its source: what to follow and which mistake to avoid. Apply them to every variant.

## Before showing

### Content

- Long names, paths, and values fit. They wrap, or they truncate with the full text on hover. Code blocks scroll inside their own box.
- The empty, loading, error, and partial states exist wherever the screen can reach them.
- Numbers in columns use tabular figures and align right.
- Each view has one primary action. Destructive actions ask for confirmation or offer undo.
- Actions give feedback, such as "Copied", "Saved", or "Failed".
- Explanatory text that repeats what the UI already shows is removed.

### Layout

- The hierarchy puts what matters most first. Spacing groups related items before borders and dividers do.
- Sizes, spacing, and radius come from the app's tokens.
- At 390px nothing scrolls sideways. Sidebars collapse into a drawer or a menu, columns stack, and tables scroll inside their box or become a list.
- At 820px and 1280px the layout uses the space, and prose lines stay under about 80 characters.

### Interaction

- Every visible control works, or shows the result of its action.
- Tab order follows the layout, and focus is visible.
- Escape closes overlays, and focus returns to the control that opened them.
- Arrow keys move between tabs.
- Tabs, dialogs, menus, and toggles use their ARIA roles and states.
- Click targets are at least 24px, or 44px for touch-first screens.

### Forms and editors

- Leaving with unsaved changes asks first, or the draft saves itself.
- A field validates when it loses focus, not on the first keystroke, and its error clears as soon as the value is fixed.
- A failed submit keeps everything the user typed.
- Submit stays enabled until the request starts, then shows progress. When a failed submit has several errors, a summary takes focus and links each one to its field.
- Each error sits next to its field and says how to fix the value.
- Read-only fields look different from disabled ones, and their text can still be selected and copied.
- Paste works in every field, including passwords and codes, and fields accept common formats, such as spaces in card numbers.

### Color

- Text contrast is at least 4.5:1, or 3:1 for large text and icons, in both light and dark.
- State is never shown by color alone. Add an icon or a word.

### Generated look

- Mock data looks real: names of different lengths, uneven numbers, and plausible dates, never "Jane Doe" or round placeholder totals.
- Decoration earns its place: no glows, gradient text, a small label above every heading, or 01, 02, 03 numbering that carries no meaning.
