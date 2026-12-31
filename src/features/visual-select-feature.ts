/**
 * `custom:visual-select-feature`: the visual select in a tile. The same
 * control as the card's, for the tile's own entity.
 *
 * @module
 */
import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import {
  checkOptions,
  checkSelect,
  isSelect,
  picturedParts,
  type SelectConfig,
} from "../controls/options";
import "../controls/options";
import { loadFormParts } from "../editor/load";
import "../editor/visual-select-feature-editor";
import {
  inPreview,
  type FeatureContext,
  type HomeAssistant,
  type LovelaceCardConfig,
} from "../ha/types";
import type { PartConfig, Slats } from "../parts";

export interface VisualSelectFeatureConfig
  extends LovelaceCardConfig, Omit<SelectConfig, "entity"> {
  /** Default: the tile's. */
  entity?: string;
  parts?: PartConfig[];
  slats?: Slats;
}

export const isSupported = (_hass: HomeAssistant, context?: FeatureContext) =>
  isSelect(context?.entity_id);

@customElement("visual-select-feature")
export class VisualSelectFeature extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @property({ attribute: false }) public context?: FeatureContext;

  @state() private _config?: VisualSelectFeatureConfig;

  private _select?: SelectConfig;

  private _parts: PartConfig[] = [];

  public setConfig(config: VisualSelectFeatureConfig): void {
    if (config.entity) {
      checkSelect({ ...config, entity: config.entity });
    } else {
      checkOptions(config);
    }

    this._config = config;
  }

  public static async getConfigElement() {
    await loadFormParts();

    return document.createElement("visual-select-feature-editor");
  }

  public static getStubConfig(): VisualSelectFeatureConfig {
    return { type: "custom:visual-select-feature" };
  }

  protected override willUpdate(changed: PropertyValues): void {
    const entity = this._config?.entity ?? this.context?.entity_id;

    if (changed.has("_config") || entity !== this._select?.entity) {
      this._select =
        this._config && entity && isSelect(entity)
          ? { ...this._config, entity }
          : undefined;
      this._parts =
        this._config?.parts ??
        (this._select ? picturedParts(this._select) : []);
    }
  }

  protected override render() {
    if (!this.hass || !this._select) {
      return nothing;
    }

    const { entity } = this._select;

    return html`<visual-cards-options
      tile
      .hass=${this.hass}
      .config=${this._select}
      .parts=${this._parts}
      .slats=${this._config?.slats ?? "horizontal"}
      .label=${this.hass.states[entity]?.attributes.friendly_name ?? entity}
      @click=${this._guard}
    ></visual-cards-options>`;
  }

  /** Nothing opens or is sent from a preview. */
  private _guard = {
    capture: true,
    handleEvent: (ev: Event) => {
      if (inPreview(this)) {
        ev.stopPropagation();
        ev.preventDefault();
      }
    },
  };

  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-select-feature": VisualSelectFeature;
  }
}
