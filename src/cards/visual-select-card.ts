/**
 * `custom:visual-select-card`: pick an option by its picture.
 *
 * @module
 */
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import {
  checkSelect,
  picturedParts,
  type SelectConfig,
} from "../controls/options";
import "../controls/options";
import { firstSelect } from "../editor/config";
import { loadFormParts } from "../editor/load";
import "../editor/visual-select-card-editor";
import {
  inCardPicker,
  type HomeAssistant,
  type LovelaceCardConfig,
  type LovelaceGridOptions,
} from "../ha/types";
import type { PartConfig, Slats } from "../parts";
import {
  bareCard,
  hasTitle,
  type BackgroundConfig,
  type TitleConfig,
} from "./title";
import "./title";

export interface VisualSelectCardConfig
  extends LovelaceCardConfig, SelectConfig, TitleConfig, BackgroundConfig {
  /** What `picture` draws. Every entity in it turns slats unless named here. */
  parts?: PartConfig[];
  slats?: Slats;
}

@customElement("visual-select-card")
export class VisualSelectCard extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  /** Set by the dashboard in the card editor: nothing is sent from there. */
  @property({ type: Boolean }) public preview = false;

  @state() private _config?: VisualSelectCardConfig;

  private _parts: PartConfig[] = [];

  public setConfig(config: VisualSelectCardConfig): void {
    // The card picker's first config, in a home without a list
    if (config.entity !== "") {
      checkSelect(config);
    }

    this._config = config;
    this._parts = config.parts ?? picturedParts(config);
  }

  public getCardSize(): number {
    return 3;
  }

  public getGridOptions(): LovelaceGridOptions {
    return { columns: 12, rows: "auto", min_columns: 3 };
  }

  public static async getConfigElement() {
    await loadFormParts();

    return document.createElement("visual-select-card-editor");
  }

  public static getStubConfig(hass: HomeAssistant, unused: string[]) {
    return firstSelect(hass, unused);
  }

  public override connectedCallback(): void {
    super.connectedCallback();
    this.preview ||= inCardPicker(this);
  }

  protected override render() {
    if (!this._config || !this.hass) {
      return nothing;
    }

    const { entity, name, background } = this._config;

    if (!entity) {
      return html`<ha-card><p>Pick a list in the editor.</p></ha-card>`;
    }

    const label =
      name ?? this.hass.states[entity]?.attributes.friendly_name ?? entity;

    const titled = hasTitle(this._config);
    const expandable = this._config.expandable === true;

    const title = titled
      ? html`<visual-cards-title
          slot=${expandable ? "title" : nothing}
          .hass=${this.hass}
          .config=${this._config}
          .entity=${entity}
          .preview=${this.preview}
        ></visual-cards-title>`
      : nothing;

    return html`<ha-card
      class=${background === "none" ? "bare" : nothing}
      ?inert=${this.preview}
    >
      ${expandable ? nothing : title}
      <visual-cards-options
        .hass=${this.hass}
        .config=${this._config}
        .parts=${this._parts}
        .slats=${this._config.slats ?? "horizontal"}
        .label=${label}
        .preview=${this.preview}
        .titled=${expandable && titled}
        >${expandable ? title : nothing}</visual-cards-options
      >
    </ha-card>`;
  }

  static override styles = [
    css`
      ha-card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        height: 100%;
        box-sizing: border-box;
        padding: 10px;
      }
      p {
        margin: 0;
        padding: 2px;
        color: var(--secondary-text-color);
      }
    `,
    bareCard,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-select-card": VisualSelectCard;
  }
}
