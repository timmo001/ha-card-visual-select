/**
 * The editor of `custom:visual-select-card`. It never calls an action.
 *
 * @module
 */
import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { VisualSelectCardConfig } from "../cards/visual-select-card";
import { configChanged, hasFixedRows, type HomeAssistant } from "../ha/types";
import type { Field } from "./form";
import {
  listField,
  pictureCovers,
  selectFields,
  selectOptions,
} from "./select-editor";
import { editorStyles } from "./styles";
import { cardPanel, tapPanel, titleActions } from "./tap-editor";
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

    const own =
      hass.states[config.entity]?.attributes.friendly_name ?? config.entity;

    return html`
      <section>
        ${selectFields(hass, config, [listField, TITLE(own)], this._change, { fixed: hasFixedRows(config) })}
      </section>
      ${pictureCovers(hass, config, this._change)}
      ${selectOptions(hass, config, config, this._change)}
      ${tapPanel(hass, config, this._change, titleActions(hass, config, this._change))}
      ${config.entity ? cardPanel(hass, config, this._change) : nothing}
    `;
  }

  static override styles = editorStyles;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-select-card-editor": VisualSelectCardEditor;
  }
}
