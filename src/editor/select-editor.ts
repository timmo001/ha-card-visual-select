/**
 * The editor of a select, wherever one is shown: every field but those of the
 * card around it.
 *
 * @module
 */
import { html } from "lit";
import type { OptionConfig, SelectConfig } from "../controls/options";
import type { HomeAssistant } from "../ha/types";
import type { PartConfig, Slats } from "../parts";
import { withOptions } from "./config";
import { form, type Field } from "./form";
import "./options-editor";
import { words } from "./words";

export const listField: Field<SelectConfig> = {
  name: "entity",
  label: words.list,
  required: true,
  selector: { entity: { filter: { domain: ["input_select", "select"] } } },
};

const FIELDS: Field<SelectConfig>[] = [
  {
    name: "columns",
    label: words.columns,
    default: words.columnsDefault,
    selector: { number: { mode: "box", min: 1, max: 12 } },
  },
  {
    name: "selected_tap_action",
    label: words.selectedTap,
    selector: { ui_action: { default_action: "none" } },
  },
];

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
  form<Config>(
    hass,
    config,
    [...first, ...(config.entity ? FIELDS : [])],
    change
  );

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
