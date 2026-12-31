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
  openMoreInfo,
  type HomeAssistant,
  type LovelaceCardConfig,
  type LovelaceGridOptions,
} from "../ha/types";
import type { PartConfig, Slats } from "../parts";

export interface VisualSelectCardConfig
  extends LovelaceCardConfig, SelectConfig {
  name?: string;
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

    const { entity, name } = this._config;

    if (!entity) {
      return html`<ha-card><p>Pick a list in the editor.</p></ha-card>`;
    }

    const title =
      name ?? this.hass.states[entity]?.attributes.friendly_name ?? entity;

    const expandable = this._config.expandable === true;

    const button = html`<button
      type="button"
      class="name"
      slot=${expandable ? "title" : nothing}
      @click=${this._moreInfo}
    >
      ${title}
    </button>`;

    return html`<ha-card ?inert=${this.preview}>
      ${expandable ? nothing : button}
      <visual-cards-options
        .hass=${this.hass}
        .config=${this._config}
        .parts=${this._parts}
        .slats=${this._config.slats ?? "horizontal"}
        .label=${title}
        .preview=${this.preview}
        .titled=${expandable}
        >${expandable ? button : nothing}</visual-cards-options
      >
    </ha-card>`;
  }

  private _moreInfo = () => {
    if (this._config) {
      openMoreInfo(this, this._config.entity);
    }
  };

  static override styles = css`
    ha-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
      height: 100%;
      box-sizing: border-box;
      padding: 10px;
    }
    .name {
      align-self: flex-start;
      max-width: 100%;
      margin: 0;
      padding: 2px;
      border: none;
      border-radius: var(--ha-border-radius-sm, 4px);
      background: none;
      color: var(--primary-text-color);
      font: inherit;
      font-size: var(--ha-font-size-m, 14px);
      font-weight: var(--ha-font-weight-medium, 500);
      line-height: 20px;
      text-align: start;
      cursor: pointer;
    }
    p {
      margin: 0;
      padding: 2px;
      color: var(--secondary-text-color);
    }
    .name:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    /* For a finger, 44 px, into the space around it */
    @media (any-pointer: coarse) {
      .name {
        position: relative;
        z-index: 1;
        box-sizing: border-box;
        min-width: 44px;
        min-height: 44px;
        margin-block: -10px -8px;
        padding-block: 12px;
      }
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-select-card": VisualSelectCard;
  }
}
