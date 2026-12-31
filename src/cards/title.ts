/**
 * The title of a card: its name, with an icon before it when asked for, and
 * what a tap, a hold and a double tap on it do. Also the look of a card without
 * a background.
 *
 * @module
 */
import { css, html, LitElement, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { Press, type PressKind } from "../controls/press";
import {
  doesSomething,
  openMoreInfo,
  runAction,
  type ActionConfig,
  type HomeAssistant,
} from "../ha/types";

export interface TitleConfig {
  name?: string;
  show_name?: boolean;
  /** Default: the entity's. */
  icon?: string;
  show_icon?: boolean;
  /** Default: more about the entity. */
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
}

export interface BackgroundConfig {
  background?: "card" | "none";
}

export const hasTitle = ({ show_name, show_icon }: TitleConfig) =>
  show_name !== false || show_icon === true;

/** Where Home Assistant has no icon for a list of its own. */
const LIST_ICON = "mdi:form-dropdown";

@customElement("visual-cards-title")
export class VisualCardsTitle extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public config: TitleConfig = {};

  /** What the actions are about, and whose icon and name it shows. */
  @property() public entity = "";

  /** In the card editor: nothing opens or is sent from there. */
  @property({ type: Boolean }) public preview = false;

  private _press = new Press(
    () => ({
      hold: doesSomething(this.config.hold_action),
      doubleTap: doesSomething(this.config.double_tap_action),
    }),
    (kind) => this._run(kind)
  );

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._press.clear();
  }

  private get _name() {
    return (
      this.config.name ??
      this.hass.states[this.entity]?.attributes.friendly_name ??
      this.entity
    );
  }

  protected override render() {
    const { show_name, tap_action, hold_action, double_tap_action } =
      this.config;

    const named = show_name !== false;

    const content = html`${this._renderIcon()}${named ? this._name : nothing}`;

    if (
      tap_action &&
      ![tap_action, hold_action, double_tap_action].some(doesSomething)
    ) {
      return html`<div class="name" aria-label=${named ? nothing : this._name}>
        ${content}
      </div>`;
    }

    return html`<button
      type="button"
      class="name"
      aria-label=${named ? nothing : this._name}
      @click=${this._press.click}
      @pointerdown=${this._press.down}
      @pointermove=${this._press.move}
      @pointerup=${this._press.up}
      @pointerleave=${this._press.leave}
      @pointercancel=${this._press.leave}
      @touchend=${this._press.touchEnd}
      @contextmenu=${this._press.menu}
    >
      ${content}
    </button>`;
  }

  private _renderIcon() {
    if (this.config.show_icon !== true) {
      return nothing;
    }

    const { icon } = this.config;
    const stateObj = this.hass.states[this.entity];

    // The one that knows the icons of integrations isn't always loaded
    return !icon && stateObj && customElements.get("ha-state-icon")
      ? html`<ha-state-icon
          .hass=${this.hass}
          .stateObj=${stateObj}
        ></ha-state-icon>`
      : html`<ha-icon
          .icon=${icon || stateObj?.attributes.icon || LIST_ICON}
        ></ha-icon>`;
  }

  private _run(kind: PressKind) {
    if (this.preview) {
      return;
    }

    const action = this.config[`${kind}_action`];

    if (kind === "tap" && !action) {
      openMoreInfo(this, this.entity);
    } else if (action && doesSomething(action)) {
      runAction(this, this.entity, action);
    }
  }

  static override styles = css`
    :host {
      display: flex;
      align-self: flex-start;
      min-width: 0;
      max-width: 100%;
    }
    .name {
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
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
    }
    button {
      cursor: pointer;
    }
    ha-icon,
    ha-state-icon {
      --mdc-icon-size: 20px;
      display: inline-flex;
      margin-inline-end: 6px;
      color: var(--secondary-text-color);
      vertical-align: top;
    }
    .name[data-held] {
      background: color-mix(in srgb, var(--primary-color) 20%, transparent);
    }
    .name:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    /* For a finger, 44 px, into the space around it */
    @media (any-pointer: coarse) {
      :host {
        position: relative;
        z-index: 1;
        margin-block: var(--title-margin, -10px -8px);
      }
      button.name {
        min-width: 44px;
        min-height: 44px;
        padding-block: 12px;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      div.name {
        padding-block: 12px;
      }
    }
  `;
}

/** For the `ha-card`: on the page like a heading. */
export const bareCard = css`
  ha-card.bare {
    padding: 0;
    border: none;
    background: none;
    box-shadow: none;
    backdrop-filter: none;
    /* There's no edge of the card to reach into */
    --title-margin: 0 -8px;
  }
`;

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-title": VisualCardsTitle;
  }
}
