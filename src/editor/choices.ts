/**
 * The choices both editors show as boxes with a picture.
 *
 * @module
 */
import { html, nothing } from "lit";
import { live } from "lit/directives/live.js";
import type { Slats, StackSide } from "../parts";
import { words } from "./words";

/** A gray that reads on a light and on a dark dialog: an image has no theme. */
const image = (paths: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 40" fill="none" stroke="#8a8f98" stroke-width="3" stroke-linecap="round">${paths}</svg>`
  )}`;

const IMAGES = {
  drawing: image(
    '<rect x="12" y="4" width="40" height="32" rx="3"/><path d="M18 13h28M18 20h28M18 27h28"/>'
  ),
  sliders: image(
    '<path d="M18 5v30M32 5v30M46 5v30"/><g fill="#8a8f98"><circle cx="18" cy="13" r="3"/><circle cx="32" cy="25" r="3"/><circle cx="46" cy="18" r="3"/></g>'
  ),
  compact: image(
    '<path d="M10 12h44M10 28h44"/><g fill="#8a8f98"><circle cx="24" cy="12" r="3"/><circle cx="42" cy="28" r="3"/></g>'
  ),
  horizontal: image('<path d="M14 6h36M14 15h36M14 24h36M14 33h36"/>'),
  vertical: image('<path d="M10 5h44M16 12v23M26 12v23M36 12v23M46 12v23"/>'),
  left: image('<path d="M10 5h44M13 12v23M19 12v23M25 12v23M31 12v23"/>'),
  right: image('<path d="M10 5h44M33 12v23M39 12v23M45 12v23M51 12v23"/>'),
};

/**
 * A choice between a few words, side by side. Home Assistant's boxes have a
 * radio button in them, which marks the picked one twice and leaves no room for
 * the word on a phone.
 */
export const wordChoice = <Value extends string>(
  name: string,
  labels: Record<Value, string>,
  values: readonly Value[],
  picked: Value,
  change: (value: Value) => void,
  images?: Record<Value, string>
) =>
  html`<div
    class=${images ? "words pictured" : "words"}
    role="radiogroup"
    aria-label=${name}
  >
    ${values.map(
      (value) =>
        html`<label>
          <input
            type="radio"
            name=${values.join(" ")}
            .checked=${live(value === picked)}
            @change=${(ev: Event) => {
              ev.stopPropagation();
              change(value);
            }}
          />
          <span
            >${images ? html`<img alt="" src=${images[value]} />` : nothing}${labels[value]}</span
          >
        </label>`
    )}
  </div>`;

/** With a picture each, under the name of the choice. */
const pictureChoice = <Value extends keyof typeof IMAGES>(
  name: string,
  labels: Record<Value, string>,
  values: readonly Value[],
  picked: Value,
  change: (value: Value) => void
) =>
  html`<div class="choice">
    <span aria-hidden="true">${name}</span>
    ${wordChoice(name, labels, values, picked, change, IMAGES)}
  </div>`;

export type BlindsLayout = "drawing" | "sliders" | "compact";

export const layoutChoice = (
  picked: BlindsLayout = "drawing",
  change: (layout: BlindsLayout) => void
) =>
  pictureChoice(
    words.layout,
    words.layouts,
    ["drawing", "sliders", "compact"],
    picked,
    change
  );

export const slatsChoice = (
  picked: Slats = "horizontal",
  change: (slats: Slats) => void
) =>
  pictureChoice(
    words.slats,
    words.slatsOptions,
    ["horizontal", "vertical"],
    picked,
    change
  );

export const stackSideChoice = (
  picked: StackSide = "left",
  change: (side: StackSide) => void
) =>
  pictureChoice(
    words.stackSide,
    words.stackSides,
    ["left", "right"],
    picked,
    change
  );
