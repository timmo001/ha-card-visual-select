/**
 * The choices both editors show as boxes with a picture.
 *
 * @module
 */
import type { Slats } from "../parts";
import type { Field } from "./form";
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
};

const boxes = <Value extends keyof typeof IMAGES>(
  labels: Record<Value, string>,
  values: Value[]
) => ({
  select: {
    mode: "box" as const,
    box_max_columns: values.length,
    options: values.map((value) => ({
      value,
      label: labels[value],
      image: IMAGES[value],
    })),
  },
});

export const layoutField: Field<{
  layout?: "drawing" | "sliders" | "compact";
}> = {
  name: "layout",
  label: words.layout,
  required: true,
  selector: boxes(words.layouts, ["drawing", "sliders", "compact"]),
};

export const slatsField: Field<{ slats?: Slats }> = {
  name: "slats",
  label: words.slats,
  required: true,
  selector: boxes(words.slatsOptions, ["horizontal", "vertical"]),
};
