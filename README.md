# Visual cards

Two Home Assistant dashboard cards and a tile feature in one install, all with a visual editor.

**Visual select** is for a select whose options are easier to tell apart by sight than by name, such as scenes or the settings of a blind. An option can have an icon, your own image or a drawing of a blind. It can also be a feature of a tile.

| Light                                                                                                                                                                                                                                      | Dark                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| ![The visual select card with four options, Open, Shade, Privacy and Closed, each with a small drawing of its slats, and Shade picked](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/visual-select-light.png) | ![The same card in the dark theme](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/visual-select-dark.png) |

**Blinds** is for a blind with more than one motor, such as two halves that turn on their own. The drawing follows the real blind, and there are two looks without it.

| Light                                                                                                                                                                                                                                                                               | Dark                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| ![The blinds card with the same four options at the top, and below them a drawing of the left and right half of a blind, each with a slider and a stop button that shows its position](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/blinds-light.png) | ![The same card in the dark theme](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/blinds-dark.png) |

They need Home Assistant 2025.6.0 or later.

<!-- ha-marketplace:exclude-start -->

## Installation

### Marketplace (Recommended)

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=timmo001&repository=ha-card-visual-select&category=plugin)

1. Open the repository in the Marketplace with the button above, or add `https://github.com/timmo001/ha-card-visual-select` as a custom repository of the type **Dashboard**
2. Select **Install**
3. Reload your browser

The Marketplace adds the dashboard resource for you.

### Manual

1. Download `visual-cards.js` from the [latest release](https://github.com/timmo001/ha-card-visual-select/releases/latest)
2. Put it in the `www` folder of your configuration
3. Add `/local/visual-cards.js` as a dashboard resource of the type **JavaScript module**

<!-- ha-marketplace:exclude-end -->

## Add a card

Edit a dashboard, select **Add card** and pick **Visual select** or **Blinds** under the community cards.

![The blinds card's editor with the option Shade open: a label, an icon, a color, an image, a drawing of its slats, a slider for the left and the right half, and the card beside it](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/editor.png)

- **Both cards:** pick the select, then put its options in order, rename them or hide them. Give an option an icon, a color or an image, with another image for dark mode. Set how far each cover goes in an option's picture, or take it from where the blinds are now.
- **How it looks and opens:** choose a grid, a row, a list or chips, what each option shows, and whether the select closes to the picked option.
- **Blinds:** add the covers, say whether each one turns the slats or moves them to the side, and choose the look and the direction of the slats.

Changing a picture in the editor never moves a blind.

## Visual select

```yaml
type: custom:visual-select-card
entity: input_select.scene
name: Scene
options:
  - option: Film
    icon: mdi:movie
    color: deep-purple
  - option: Reading
    image: /local/reading.png
    dark_mode_image: /local/reading-dark.png
```

| Option                | Does                                                                                                                                                                               |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entity`              | A `select` or `input_select`                                                                                                                                                       |
| `name`                | Shown above the options. Default: the entity's name                                                                                                                                |
| `options`             | The order to show them in. Each has an `option`, and optionally a `label`, `icon`, `image`, `dark_mode_image`, `color`, `picture` and `hidden`. Options it doesn't name come after |
| `layout`              | `grid` (default), `row` for one line that scrolls sideways, `list` with each picture beside its name, or `chips`                                                                   |
| `columns`             | How many beside each other, in a `grid` or a `list`. Default: as many as fit, in even rows. A `list` shows fewer where the names need the width                                    |
| `show_label`          | `false` shows only the pictures. An option without a picture keeps its name                                                                                                        |
| `show_picture`        | `false` shows only the names                                                                                                                                                       |
| `picture_size`        | `small`, `medium` (default) or `large`. Chips are always small                                                                                                                     |
| `color`               | The color of the picked option: a Home Assistant color name or any CSS color. An option's own `color` comes first                                                                  |
| `selected_tap_action` | A dashboard action for a tap on the option that's already picked. Default: nothing                                                                                                 |
| `expandable`          | `true` closes it to the picked option. A tap opens it, and a pick closes it again                                                                                                  |
| `expand_mode`         | `inline` (default) opens in place, and the cards below move down. `dialog` opens over the page. In a card too low to open in place, it opens over the page as well                 |
| `collapsed_count`     | How many of the first options stay when it's closed, beside a box that opens the rest. Default: 0, only the picked one                                                             |
| `close_on_select`     | `false` keeps it open after a pick                                                                                                                                                 |
| `expanded`            | `true` starts open when the page loads, in place only                                                                                                                              |
| `slats`, `parts`      | Only for `picture`, as in the blinds card. Without `parts`, every cover in a picture turns slats                                                                                   |

### Ways to show it

`layout` sets how the options are laid out, and `show_label`, `show_picture` and `picture_size` what each one shows.

| Light                                                                                                                                                                                                                                                   | Dark                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| ![Four visual select cards with the same six scenes, as a grid, a row that scrolls sideways, a list in two columns and chips, each with Film picked](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/ways-to-show-light.png) | ![The same cards in the dark theme](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/ways-to-show-dark.png) |

A `row` starts at the picked option. Swipe it, drag it with the mouse or use the arrow keys: only a tap, a click, Enter or Space picks.

### Open and close it

With `expandable: true` the card closes to the picked option. A tap opens it, in place or over the page, and a pick closes it again. Escape closes it too, and so does the browser's back button when it's open over the page.

| Light                                                                                                                                                                                                                       | Dark                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ![The same visual select card twice: closed, with only the picked scene Film, and open in place, with all six scenes](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/open-and-closed-light.png) | ![The same cards in the dark theme](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/open-and-closed-dark.png) |

Just after it opens or closes, other things are under your finger than a moment ago. So that a second tap doesn't move anything:

- For 0.4 seconds after a select opens or closes, presses on other cards don't count either, Stop buttons of other cards included. Closing it with Escape has no such wait.
- Options that have just appeared take no press for 0.6 seconds.
- The blinds card's own Stop buttons always work.

### Draw a blind

An option's `picture` lists where each cover goes, and the card draws the blind like that:

```yaml
picture:
  cover.left: 40
  cover.right: 0
```

### In a tile

The same select as a feature of a tile, for a `select` or `input_select`. Add **Visual select** to the tile's features, or in YAML:

```yaml
type: tile
entity: input_select.scene
features:
  - type: custom:visual-select-feature
    options:
      - option: Film
        icon: mdi:movie
```

| Light                                                                                                                                                                                                                       | Dark                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| ![Three tiles with the feature: a row of chips, six icons without names, and one that is closed to the picked option of a blind](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/tile-light.png) | ![The same tiles in the dark theme](https://raw.githubusercontent.com/timmo001/ha-card-visual-select/main/docs/tile-dark.png) |

It takes the card's options, except `name`. `entity` is the tile's, unless it's set. Two defaults differ, as a tile has one low row for each feature:

- `layout` is `chips`, on one line that scrolls sideways. With `expandable` it's `grid`, for the options over the page.
- `expand_mode` is `dialog`.

A `grid` with `show_label: false` fits in the row as well. Everything else needs the tile's height set to automatic (`grid_options: rows: auto`). In a tile with a fixed height that's too low, it's one line that scrolls sideways, and opens over the page.

## Blinds

```yaml
type: custom:blinds-card
layout: drawing
slats: horizontal
parts:
  - entity: cover.left
    name: Left
    kind: tilt
  - entity: cover.right
    name: Right
    kind: tilt
setting:
  entity: input_select.blinds
  options:
    - option: Open
      picture:
        cover.left: 40
        cover.right: 40
```

| Option    | Does                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------ |
| `parts`   | The covers, each with an `entity`, a `name` and a `kind`: `tilt` turns slats, `slide` moves them across      |
| `slats`   | `horizontal` for a venetian blind (default), `vertical` for hanging slats on a rail, which stack at the left |
| `setting` | A select drawn as pictures at the top, with the first card's options                                         |
| `layout`  | `drawing` (default), `sliders` or `compact`                                                                  |

- Slats are drawn level from 40 to 50, closed downwards at 0 and closed upwards at 100.
- A slider sends once, when a drag is let go. A tap or a click sends nothing, and Escape cancels a drag.
- A cover that supports stop always has a stop button, with its value on it.
- A cover that doesn't say its position, or can't be put at one, has the open, stop and close buttons it supports instead.
- Removing a cover in the editor leaves its numbers in the options' pictures. They aren't drawn, and come back if the cover is added again.
- On a touch screen, sliders and drawings are dragged by their knob. Anywhere else on them scrolls the page.
- With the keyboard, the arrow keys only change the value a slider shows. Enter, Space or leaving the slider sends it, and Escape cancels.

<!-- ha-marketplace:exclude-start -->

## Development

The tools are pinned in `mise.toml`:

```sh
mise install
mise run check
```

`mise run check` lints, checks formatting, runs the tests and builds `dist/visual-cards.js`. `pnpm start` rebuilds on every change and serves `dist/` on port 4000, and `pnpm publish-to-local` copies a build to a Home Assistant instance over SSH, set in `.env` (see `.env.example`).

To release, bump `version` in `package.json`, then publish a GitHub release with that version as its tag, like `0.1.0`. The Release workflow builds the cards and attaches `visual-cards.js`.

<!-- ha-marketplace:exclude-end -->
