/**
 * The editor of a select, wherever one is shown: every field but those of the
 * card around it.
 *
 * @module
 */
import { mdiViewGridOutline } from "@mdi/js";
import { html, nothing } from "lit";
import {
  hasPicture,
  lookOf,
  type OptionConfig,
  type SelectConfig,
} from "../controls/options";
import type { HomeAssistant } from "../ha/types";
import type { PartConfig, Slats } from "../parts";
import { wordChoice } from "./choices";
import { LOOK, withLook, withOptions } from "./config";
import { form, type Field } from "./form";
import "./options-editor";
import "./panel";
import { words } from "./words";

export const listField: Field<SelectConfig> = {
  name: "entity",
  label: words.list,
  required: true,
  selector: { entity: { filter: { domain: ["input_select", "select"] } } },
};

const COLUMNS: Field<SelectConfig> = {
  name: "columns",
  label: words.columns,
  default: words.columnsDefault,
  selector: { number: { mode: "box", min: 1, max: 12 } },
};

const SHOWN: Field<SelectConfig>[] = [
  { name: "show_label", label: words.showLabels, selector: { boolean: {} } },
  {
    name: "show_picture",
    label: words.showPictures,
    selector: { boolean: {} },
  },
];

const SIZE: Field<SelectConfig> = {
  name: "picture_size",
  label: words.pictureSize,
  required: true,
  selector: {
    select: {
      mode: "dropdown",
      options: (["small", "medium", "large"] as const).map((value) => ({
        value,
        label: words.pictureSizes[value],
      })),
    },
  },
};

const COLOR: Field<SelectConfig> = {
  name: "color",
  label: words.color,
  selector: { ui_color: {} },
};

const SELECTED_TAP: Field<SelectConfig> = {
  name: "selected_tap_action",
  label: words.selectedTap,
  selector: { ui_action: { default_action: "none" } },
};

/** Only the fields that change something as the select is shown now. */
const lookFields = (config: SelectConfig): Field<SelectConfig>[] => {
  const { layout, pictures } = lookOf(config);
  const pictured = config.options?.some(hasPicture) ?? false;

  return [
    ...(layout === "grid" || layout === "list" ? [COLUMNS] : []),
    ...(pictured ? SHOWN : []),
    ...(pictured && pictures && layout !== "chips" ? [SIZE] : []),
    COLOR,
  ];
};

const lookPanel = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  change: (config: Config) => void
) => {
  const { layout } = lookOf(config);
  const changed = (after: Config) => change(withLook(config, after));

  return html`<visual-cards-panel
    .header=${words.layout}
    .icon=${mdiViewGridOutline}
    .summary=${words.ways[layout]}
  >
    ${wordChoice(
      words.layout,
      words.ways,
      ["grid", "row", "list", "chips"],
      layout,
      (way) => changed({ ...config, layout: way })
    )}
    ${form<Config>(hass, config, lookFields(config), changed, LOOK)}
  </visual-cards-panel>`;
};

/**
 * `first` is what the card around it asks before the select's own fields, which
 * say nothing until there's a list.
 */
export const selectFields = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  first: Field<Config>[],
  change: (config: Config) => void
) =>
  html`${form<Config>(hass, config, first, change)}
  ${
    config.entity
      ? html`${lookPanel(hass, config, change)}
        ${form<Config>(hass, config, [SELECTED_TAP], change)}`
      : nothing
  }`;

export const selectOptions = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  drawn: {
    parts: PartConfig[];
    slats?: Slats;
    /** Icon, color and images too, not only the drawn picture. */
    looks?: boolean;
  },
  change: (config: Config) => void
) =>
  html`<section>
    <h3>${words.options}</h3>
    <visual-cards-options-editor
      .looks=${drawn.looks ?? false}
      .hass=${hass}
      .entity=${config.entity}
      .options=${config.options}
      .parts=${drawn.parts}
      .slats=${drawn.slats ?? "horizontal"}
      @options-changed=${(ev: CustomEvent<{ options: OptionConfig[] }>) =>
        change(withOptions(config, ev.detail.options))}
    ></visual-cards-options-editor>
  </section>`;
