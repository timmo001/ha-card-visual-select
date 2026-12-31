# Visual cards

Two Home Assistant dashboard cards that share their code: one shows the options of a select as pictures, the other is one card for a whole blind system. Both can be set up in the dashboard's card editor, or in YAML.

## Install

Build with `mise run build`, copy `dist/visual-cards.js` to Home Assistant's `www` folder, and add `/local/visual-cards.js` as a JavaScript module under the dashboard resources.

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
| `columns`             | How many beside each other. Default: as many as fit, in even rows                                                                                                                  |
| `selected_tap_action` | A dashboard action for a tap on the option that's already picked. Default: nothing                                                                                                 |
| `slats`, `parts`      | Only for `picture`, as in the blinds card. Without `parts`, every cover in a picture turns slats                                                                                   |

An option's `picture` lists where each cover goes, and the card draws the blind like that:

```yaml
picture:
  cover.left: 40
  cover.right: 0
```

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
