/**
 * Home Assistant's own form, as the editors use it.
 *
 * @module
 */
import { html } from "lit";
import type { BackgroundConfig, TitleConfig } from "../cards/title";
import type { SelectConfig } from "../controls/options";
import type { HomeAssistant } from "../ha/types";
import { withForm } from "./config";

/** The ones of Home Assistant's selectors the editors use. */
type Selector =
  | {
      entity: {
        filter?: { domain: string | string[] };
        exclude_entities?: string[];
      };
    }
  | {
      select: {
        mode: "list" | "dropdown";
        multiple?: boolean;
        custom_value?: boolean;
        options: { value: string; label: string }[];
      };
    }
  | { boolean: object }
  | { number: { mode: "box"; min: number; max: number } }
  | { ui_action: { default_action: "none" | "more-info" } }
  | { text: object }
  | { object: object }
  | { icon: object }
  | { ui_color: object };

export interface Field<Config> {
  name: keyof Config & string;
  label: string;
  /** What an empty field stands for, which it shows as its placeholder. */
  default?: string;
  helper?: string;
  required?: boolean;
  disabled?: boolean;
  selector: Selector;
}

/** These have the same defaults in every config that has them. */
export type Shown<Config> =
  Partial<Config> | Partial<SelectConfig> | (TitleConfig & BackgroundConfig);

/**
 * A form for some fields of a config. `shown` holds the defaults of fields the
 * config doesn't have, which are only saved when they're picked.
 */
export const form = <Config extends object>(
  hass: HomeAssistant,
  config: Config,
  fields: Field<Config>[],
  change: (config: Config) => void,
  shown: Shown<Config> = {}
) => {
  const data: Partial<Config> = {};
  Object.assign(data, shown);

  for (const { name } of fields) {
    if (config[name] !== undefined) {
      data[name] = config[name];
    }
  }

  return html`<ha-form
    .hass=${hass}
    .data=${data}
    .schema=${fields}
    .computeLabel=${({ label }: Field<Config>) => label}
    .computeHelper=${({ helper }: Field<Config>) => helper}
    @value-changed=${(ev: CustomEvent<{ value: Partial<Config> }>) => {
      ev.stopPropagation();

      const { value } = ev.detail;

      // Clearing a field that's needed changes nothing
      const cleared = fields.some(
        ({ name, required }) => required && data[name] && !value[name]
      );

      const names = fields.map(({ name }) => name);
      const changed = cleared ? config : withForm(config, names, data, value);

      if (changed !== config) {
        change(changed);
      }
    }}
  ></ha-form>`;
};
