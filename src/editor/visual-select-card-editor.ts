/**
 * The editor of `custom:visual-select-card`. It never calls an action.
 *
 * @module
 */
import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { VisualSelectCardConfig } from "../cards/visual-select-card";
import { picturedParts } from "../controls/options";
import { configChanged, type HomeAssistant } from "../ha/types";
import type { PartConfig } from "../parts";
import { withFirstSlide, withValue } from "./config";
import type { Field } from "./form";
import "./parts-editor";
import { choice, slatsField } from "./choices";
import { listField, selectFields, selectOptions } from "./select-editor";
import { editorStyles } from "./styles";
import { words } from "./words";

const TITLE = (own: string): Field<VisualSelectCardConfig> => ({
  name: "name",
  label: words.selectName,
  default: own,
  selector: { text: {} },
});

@customElement("visual-select-card-editor")
export class VisualSelectCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private _config?: VisualSelectCardConfig;

  /** Throwing sends the person to the code editor. */
  public setConfig(config: VisualSelectCardConfig): void {
    if (config.options !== undefined && !Array.isArray(config.options)) {
      throw new Error("Set options to a list");
    }

    this._config = config;
  }

  private _change = (config: VisualSelectCardConfig) => {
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

    const pictured = picturedParts(config);
    const parts = config.parts ?? pictured;

    const own =
      hass.states[config.entity]?.attributes.friendly_name ?? config.entity;

    return html`
      <section>
        ${selectFields(hass, config, [listField, TITLE(own)], this._change)}
      </section>
      <section>
        <h3>${words.pictureCovers}</h3>
        <p>${words.pictureCoversHint}</p>
        <visual-cards-parts-editor
          .hass=${hass}
          .parts=${parts}
          @parts-changed=${(ev: CustomEvent<{ parts: PartConfig[] }>) => {
            const changed = ev.detail.parts;

            // Left out, the covers come from the pictures again
            this._change(
              withValue(
                withFirstSlide(config, parts, changed),
                "parts",
                changed.length || pictured.length ? changed : undefined
              )
            );
          }}
        ></visual-cards-parts-editor>
        ${
          parts.length
            ? choice<VisualSelectCardConfig>(
                hass,
                config,
                slatsField,
                this._change,
                { slats: "horizontal" }
              )
            : nothing
        }
      </section>
      ${selectOptions(
        hass,
        config,
        { parts, slats: config.slats, looks: true },
        this._change
      )}
    `;
  }

  static override styles = editorStyles;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-select-card-editor": VisualSelectCardEditor;
  }
}
