/**
 * The editor of `custom:blinds-card`. It never calls an action.
 *
 * @module
 */
import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { BlindsCardConfig } from "../cards/blinds-card";
import type { OptionConfig, SelectConfig } from "../controls/options";
import { configChanged, type HomeAssistant } from "../ha/types";
import type { PartConfig } from "../parts";
import { withFirstSlide, withOptions, withValue } from "./config";
import { form, type Field } from "./form";
import "./options-editor";
import "./parts-editor";
import { choice, layoutField, slatsField } from "./choices";
import { editorStyles } from "./styles";
import { words } from "./words";

/** The card can't do without its covers, but the editor starts there. */
type Config = Omit<BlindsCardConfig, "parts"> & { parts?: PartConfig[] };

const SETTING: Field<SelectConfig> = {
  name: "entity",
  label: words.list,
  selector: { entity: { filter: { domain: ["input_select", "select"] } } },
};

const SELECTED_TAP: Field<SelectConfig> = {
  name: "selected_tap_action",
  label: words.selectedTap,
  selector: { ui_action: { default_action: "none" } },
};

@customElement("blinds-card-editor")
export class BlindsCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private _config?: Config;

  /** Throwing sends the person to the code editor. */
  public setConfig(config: Config): void {
    if (config.parts !== undefined && !Array.isArray(config.parts)) {
      throw new Error("Set parts to a list of covers");
    }

    this._config = config;
  }

  private _change = (config: Config) => {
    if (config !== this._config) {
      this._config = config;
      configChanged(this, config);
    }
  };

  protected override render() {
    const { hass, _config: config } = this;

    if (!hass || !config) {
      return nothing;
    }

    const { parts = [], setting, slats = "horizontal" } = config;

    const changeSetting = (changed: SelectConfig | undefined) =>
      this._change(withValue(config, "setting", changed));

    return html`
      ${choice<Config>(hass, config, layoutField, this._change, {
        layout: "drawing",
      })}
      ${choice<Config>(hass, config, slatsField, this._change, {
        slats: "horizontal",
      })}
      <section>
        <h3>${words.covers}</h3>
        <p>${parts.length ? words.coversHint : words.noCovers}</p>
        <visual-cards-parts-editor
          .hass=${hass}
          .parts=${parts}
          @parts-changed=${(ev: CustomEvent<{ parts: PartConfig[] }>) =>
            this._change({
              ...withFirstSlide(config, parts, ev.detail.parts),
              parts: ev.detail.parts,
            })}
        ></visual-cards-parts-editor>
      </section>
      <section>
        <h3>${words.setting}</h3>
        <p>${words.settingHint}</p>
        ${form<SelectConfig>(
          hass,
          setting ?? { entity: "" },
          setting ? [{ ...SETTING, required: true }, SELECTED_TAP] : [SETTING],
          changeSetting
        )}
        ${
          setting
            ? html`<ha-button
                appearance="plain"
                @click=${() => changeSetting(undefined)}
                >${words.removeSetting}</ha-button
              >`
            : nothing
        }
      </section>
      ${
        setting
          ? html`<section>
              <h3>${words.options}</h3>
              <visual-cards-options-editor
                .hass=${hass}
                .entity=${setting.entity}
                .options=${setting.options}
                .parts=${parts}
                .slats=${slats}
                @options-changed=${(
                  ev: CustomEvent<{ options: OptionConfig[] }>
                ) => changeSetting(withOptions(setting, ev.detail.options))}
              ></visual-cards-options-editor>
            </section>`
          : nothing
      }
    `;
  }

  static override styles = editorStyles;
}

declare global {
  interface HTMLElementTagNameMap {
    "blinds-card-editor": BlindsCardEditor;
  }
}
