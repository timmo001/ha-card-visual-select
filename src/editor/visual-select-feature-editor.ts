/**
 * The editor of `custom:visual-select-feature`: the card's, without what the
 * tile itself has. It never calls an action.
 *
 * @module
 */
import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { SelectConfig } from "../controls/options";
import type { VisualSelectFeatureConfig } from "../features/visual-select-feature";
import {
  configChanged,
  type FeatureContext,
  type HomeAssistant,
} from "../ha/types";
import { withValue } from "./config";
import { pictureCovers, selectFields, selectOptions } from "./select-editor";
import { editorStyles } from "./styles";
import { tapPanel } from "./tap-editor";

type Config = VisualSelectFeatureConfig & SelectConfig;

@customElement("visual-select-feature-editor")
export class VisualSelectFeatureEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @property({ attribute: false }) public context?: FeatureContext;

  @state() private _config?: VisualSelectFeatureConfig;

  /** Throwing sends the person to the code editor. */
  public setConfig(config: VisualSelectFeatureConfig): void {
    if (config.options !== undefined && !Array.isArray(config.options)) {
      throw new Error("Set options to a list");
    }

    this._config = config;
  }

  /** The tile's entity is only for the fields: it's never saved. */
  private _change = (changed: Config) => {
    const config: VisualSelectFeatureConfig = this._config?.entity
      ? changed
      : withValue<VisualSelectFeatureConfig, "entity">(
          changed,
          "entity",
          undefined
        );

    if (JSON.stringify(config) !== JSON.stringify(this._config)) {
      this._config = config;
      configChanged(this, config);
    }
  };

  protected override render() {
    const { hass, _config: own } = this;
    const entity = own?.entity ?? this.context?.entity_id;

    if (!hass || !own || !entity) {
      return nothing;
    }

    const config: Config = { ...own, entity };

    return html`
      <section>
        ${selectFields<Config>(hass, config, [], this._change, { tile: true })}
      </section>
      ${pictureCovers<Config>(hass, config, this._change)}
      ${selectOptions<Config>(hass, config, config, this._change)}
      ${tapPanel<Config>(hass, config, this._change)}
    `;
  }

  static override styles = editorStyles;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-select-feature-editor": VisualSelectFeatureEditor;
  }
}
