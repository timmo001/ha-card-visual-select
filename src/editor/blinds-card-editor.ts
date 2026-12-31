/**
 * The editor of `custom:blinds-card`. It never calls an action.
 *
 * @module
 */
import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { BlindsCardConfig } from "../cards/blinds-card";
import type { SelectConfig } from "../controls/options";
import { configChanged, hasFixedRows, type HomeAssistant } from "../ha/types";
import type { PartConfig } from "../parts";
import { withFirstSlide, withValue } from "./config";
import "./parts-editor";
import { layoutChoice, slatsChoice } from "./choices";
import { listField, selectFields, selectOptions } from "./select-editor";
import { editorStyles } from "./styles";
import { tapPanel } from "./tap-editor";
import { words } from "./words";

/** The card can't do without its covers, but the editor starts there. */
type Config = Omit<BlindsCardConfig, "parts"> & { parts?: PartConfig[] };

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
      ${layoutChoice(config.layout, (layout) =>
        this._change(withValue(config, "layout", layout))
      )}
      ${slatsChoice(config.slats, (value) =>
        this._change(withValue(config, "slats", value))
      )}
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
        ${selectFields<SelectConfig>(
          hass,
          setting ?? { entity: "" },
          [{ ...listField, required: Boolean(setting) }],
          changeSetting,
          { fixed: hasFixedRows(config) }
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
          ? html`${selectOptions(hass, setting, { parts, slats }, changeSetting)}
            ${tapPanel(hass, setting, changeSetting)}`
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
