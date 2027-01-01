# Visual cards

Two Home Assistant dashboard cards, `custom:visual-select-card` and `custom:blinds-card`, and a tile feature, `custom:visual-select-feature`, in Lit and TypeScript, built into one module, `dist/visual-cards.js`.

## Layout

- `src/visual-cards.ts`: the entry point
- `src/cards/`: the two cards. `title.ts` is the title with its icon and actions, and the look without a background
- `src/features/`: the tile feature
- `src/controls/options.ts`: the radio group the cards and the feature use, with its opening and closing
- `src/controls/order.ts`: the order of the options, and Home Assistant's history behind it. Which options show, and where, is only worked out when they're drawn or opened: they never move while they're on screen
- `src/controls/conditions.ts`: checks an option's `visibility`, as the frontend's own `validate-condition.ts` does
- `src/controls/press.ts`: tells a tap, a hold and a double tap apart, with the frontend's times. A hold or a double tap never picks
- `src/controls/question.ts`: asks before a pick is sent
- `src/controls/rest.ts`: the time after opening or closing in which no press counts, but for what has `data-always`: every Stop button needs it
- `src/controls/back.ts`: the browser's back button, for what's open over the page
- `src/controls/over.ts`: what's open over the page, in Home Assistant's own popover or bottom sheet. An older Home Assistant gets the dialog in `options.ts`. A press outside closes it on the click, never sooner: it would end on the card below
- `src/controls/swipe.ts`: the row of options that scrolls sideways
- `src/controls/slider.ts`: the slider behind every control, with the rules for touch
- `src/controls/settle.ts`: what was asked for, until Home Assistant catches up
- `src/drawing/`: `geometry.ts` places the slats, `picture.ts` draws small pictures and `window.ts` the large one
- `src/editor/`: the editors of the cards and the feature. `select-editor.ts` holds a select's own fields, for every card that shows one, `tap-editor.ts` the panels for the actions and for the card itself, `config.ts` changes a config and `words.ts` holds every word they show
- `src/parts.ts`: how a cover is read and moved. Only this file knows of `invert`: everything else, `picture` too, counts in where the blind is
- `src/ha/types.ts`: the parts of the frontend's `hass` the cards use

## Rules

- These move real motors. Send only what the person clearly meant: once, when a drag is let go, and never from a tap, a scroll, an arrow key or the card editor's preview.
- Never try a change on a real home: use a throwaway Home Assistant with template covers.
- Tests cover what could break unnoticed: position to angle, requests that aren't confirmed, and every way a command was once sent by accident.

## Checks

`mise run check` runs lint, the format check, the tests and the build.

`hk.pkl` is the pre-push hook: the shared Markdown, YAML, Actions and shell lints, plus Oxlint. Install it once with `hk install`.

## Rollout

- CI runs Lint, Build, Test and Marketplace Validate from the shared workflows in `timmo001/workflows`, pinned to a tag. Renovate's config is read by Upkeep, which opens and lands dependency updates.
- A release is a published GitHub release. Bump `version` in `package.json` first. The Release workflow builds `visual-cards.js` and attaches it. That name has to stay the same as `filename` in `hacs.json`. Don't hand-edit `dist/`.
- `demo.yaml` is a live demo for timmo.dev, read at each release. Its entities are made up, and so are the ones in the pictures in `docs/`: never use a real home's.
- The README's install steps are what Marketplace users follow, so keep them accurate when install changes.
