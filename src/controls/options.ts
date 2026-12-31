/**
 * The options of a select as boxes with pictures: one radio group, used by
 * both cards.
 *
 * @module
 */
import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { customElement, property, queryAll, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import { settingPicture } from "../drawing/picture";
import { runAction, type ActionConfig, type HomeAssistant } from "../ha/types";
import { isAvailable, type PartConfig, type Slats } from "../parts";
import { PendingPick } from "./settle";

export interface OptionConfig {
  option: string;
  label?: string;
  icon?: string;
  image?: string;
  dark_mode_image?: string;
  color?: string;
  picture?: Record<string, number>;
  hidden?: boolean;
}

export interface SelectConfig {
  entity: string;
  options?: OptionConfig[];
  columns?: number;
  selected_tap_action?: ActionConfig;
}

const LEAST_WIDTH = 76;
const GAP = 8;

/** Throws what the dashboard shows in place of the card. */
export const checkSelect = (config: Partial<SelectConfig> | undefined) => {
  const domain = config?.entity?.split(".")[0];

  if (domain !== "select" && domain !== "input_select") {
    throw new Error("Set entity to a select or input_select");
  }

  if (config?.options?.some((option) => !option?.option)) {
    throw new Error("Every item of options needs an option");
  }
};

/** The options named in the config first, then the rest of the entity's. */
export const orderedOptions = (
  configured: OptionConfig[] = [],
  available: string[] = []
): OptionConfig[] => [
  ...configured.filter(
    ({ option, hidden }) => !hidden && available.includes(option)
  ),
  ...available.flatMap((name) =>
    configured.some(({ option }) => option === name) ? [] : [{ option: name }]
  ),
];

/** The covers in the pictures, which turn slats unless the config says so. */
export const picturedParts = (config: SelectConfig): PartConfig[] =>
  [
    ...new Set(
      config.options?.flatMap(({ picture }) => Object.keys(picture ?? {}))
    ),
  ].map((entity) => ({ entity, kind: "tilt" }));

/**
 * How many options go beside each other at each width, as CSS: measured in a
 * script, they'd move everything below them just after the page loads. Full
 * rows look better than one long and one short.
 */
const columnRules = (count: number, most?: number) => {
  if (most) {
    return `.group { --columns: ${Math.max(1, Math.min(count, most))} }`;
  }

  return Array.from({ length: count }, (_, index) => {
    const fit = index + 1;
    const width = fit * LEAST_WIDTH + index * GAP;

    return `@container (min-width: ${width}px) {
      .group { --columns: ${Math.ceil(count / Math.ceil(count / fit))} }
    }`;
  }).join("\n");
};

const themeColor = (color: string) =>
  /^[a-z-]+$/.test(color) ? `var(--${color}-color, ${color})` : color;

@customElement("visual-cards-options")
export class VisualCardsOptions extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public config!: SelectConfig;

  @property({ attribute: false }) public parts: PartConfig[] = [];

  @property() public slats: Slats = "horizontal";

  @property() public label = "";

  /** Shown in the card editor: nothing is sent from there. */
  @property({ type: Boolean }) public preview = false;

  @queryAll(".option") private _buttons!: NodeListOf<HTMLElement>;

  /** Where the arrow keys are: focused, not picked. */
  @state() private _focused?: string;

  private _pending = new PendingPick(() => this.requestUpdate());

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._focused = undefined;
    this._pending.clear();
  }

  private get _stateObj() {
    return this.hass.states[this.config.entity];
  }

  protected override shouldUpdate(changed: PropertyValues<this>): boolean {
    const old = changed.get("hass");

    return (
      changed.size !== 1 ||
      !old ||
      old.states[this.config.entity] !== this._stateObj ||
      old.themes?.darkMode !== this.hass.themes?.darkMode
    );
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("hass") && this._stateObj) {
      this._pending.stateChanged(this._stateObj.state);
    }
  }

  protected override render() {
    const stateObj = this._stateObj;
    const available: string[] = stateObj?.attributes.options ?? [];
    const configured = this.config.options;

    const options = isAvailable(stateObj)
      ? orderedOptions(configured, available)
      : orderedOptions(
          configured,
          available.length ? available : configured?.map(({ option }) => option)
        );

    if (!stateObj || !options.length) {
      return html`<div class="empty">
        ${stateObj ? this.hass.formatEntityState(stateObj) : `${this.config.entity} not found`}
      </div>`;
    }

    const disabled = !isAvailable(stateObj);

    const picked = disabled
      ? undefined
      : (this._pending.option ?? stateObj.state);

    const reachable =
      [this._focused, picked].find((name) =>
        options.some(({ option }) => option === name)
      ) ?? options[0].option;

    return html`<style>
        ${columnRules(options.length, this.config.columns)}
      </style>
      <div
        class="group"
        role="radiogroup"
        aria-label=${this.label}
        aria-disabled=${disabled}
        @keydown=${this._keyDown}
        @focusin=${this._focusIn}
        @focusout=${this._focusOut}
      >
        ${options.map((option) =>
          this._renderOption(
            option,
            option.option === picked,
            option.option === reachable,
            disabled
          )
        )}
      </div>`;
  }

  private _renderOption(
    config: OptionConfig,
    picked: boolean,
    reachable: boolean,
    disabled: boolean
  ) {
    const stateObj = this._stateObj;

    const label =
      config.label ??
      (stateObj
        ? this.hass.formatEntityState(stateObj, config.option)
        : config.option);

    return html`<button
      type="button"
      role="radio"
      class=${classMap({ option: true, picked })}
      style=${config.color ? styleMap({ "--option-color": themeColor(config.color) }) : nothing}
      aria-checked=${picked}
      tabindex=${reachable ? 0 : -1}
      ?disabled=${disabled}
      data-option=${config.option}
      @click=${this._click}
    >
      ${this._renderPicture(config)}
      <span class="label">${label}</span>
    </button>`;
  }

  private _renderPicture({
    picture,
    image,
    dark_mode_image,
    icon,
  }: OptionConfig) {
    if (picture) {
      return settingPicture(picture, this.parts, this.slats);
    }

    if (image) {
      const dark = this.hass.themes?.darkMode && dark_mode_image;

      return html`<img alt="" src=${dark ? dark_mode_image : image} />`;
    }

    return icon ? html`<ha-icon .icon=${icon}></ha-icon>` : nothing;
  }

  private _click = (ev: Event & { currentTarget: HTMLElement }) => {
    const { option } = ev.currentTarget.dataset;

    if (
      option !== undefined &&
      !this.preview &&
      !this._pending.isRepeat(option)
    ) {
      if (option !== (this._pending.option ?? this._stateObj?.state)) {
        this._send(option);
      } else if (this.config.selected_tap_action) {
        this._pending.pressed(option);
        runAction(this, this.config.entity, this.config.selected_tap_action);
      }
    }
  };

  private _focusIn = (ev: Event & { target: HTMLElement }) => {
    this._focused = ev.target.dataset.option;
  };

  private _focusOut = () => {
    this._focused = undefined;
  };

  /**
   * The arrow keys only move the focus: an option can move motors, so it takes
   * Space or Enter, which click the button.
   */
  private _keyDown = (ev: KeyboardEvent & { target: HTMLElement }) => {
    // Held down, Enter clicks again and again
    if (ev.key === "Enter" && ev.repeat) {
      ev.preventDefault();

      return;
    }

    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      ev.key
    ];

    if (step === undefined || ev.ctrlKey || ev.metaKey || ev.altKey) {
      return;
    }

    ev.preventDefault();

    const buttons = [...this._buttons];

    const at = buttons.indexOf(ev.target);
    const next = buttons[(at + step + buttons.length) % buttons.length];
    next.focus();
  };

  private _send(option: string) {
    const current = this._stateObj?.state;

    if (current === undefined) {
      return;
    }

    this._pending.pick(option, current);
    this.dispatchEvent(new CustomEvent("option-sent"));
    this.hass
      .callService(
        this.config.entity.split(".")[0],
        "select_option",
        { option },
        { entity_id: this.config.entity }
      )
      .catch(() => this._pending.failed(option));
  }

  static override styles = css`
    :host {
      display: block;
      min-width: 0;
      container-type: inline-size;
    }
    .group {
      display: grid;
      grid-template-columns: repeat(var(--columns, 1), minmax(0, 1fr));
      grid-auto-rows: 1fr;
      gap: 8px;
    }
    .empty {
      color: var(--secondary-text-color);
    }
    .option {
      --color: var(
        --option-color,
        var(--visual-cards-color, var(--primary-color))
      );
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-width: 0;
      margin: 0;
      padding: 10px 4px 8px;
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-lg, 12px);
      background: none;
      color: var(--primary-text-color);
      font: inherit;
      cursor: pointer;
      outline: none;
      -webkit-tap-highlight-color: transparent;
      transition:
        background-color 180ms ease-in-out,
        border-color 180ms ease-in-out;
    }
    @media (hover: hover) {
      .option:hover:not(:disabled) {
        background: color-mix(in srgb, var(--color) 8%, transparent);
      }
    }
    .option.picked {
      border-color: var(--color);
      box-shadow: inset 0 0 0 1px var(--color);
      background: color-mix(in srgb, var(--color) 16%, transparent);
    }
    .option:focus-visible {
      outline: 2px solid var(--color);
      outline-offset: 2px;
    }
    .option:disabled {
      cursor: not-allowed;
      opacity: 0.45;
    }
    .label {
      max-width: 100%;
      font-size: var(--ha-font-size-s, 12px);
      line-height: 1.25;
      text-align: center;
      text-wrap: balance;
      overflow-wrap: anywhere;
    }
    .picked .label {
      font-weight: var(--ha-font-weight-medium, 500);
    }
    .picture {
      display: block;
      flex: none;
      width: 52px;
      max-width: calc(100% - 16px);
      height: 41px;
      fill: var(--secondary-text-color);
    }
    .picked .picture,
    .picked ha-icon {
      fill: var(--color);
      color: var(--color);
    }
    .arrow {
      fill: none;
      stroke: var(--secondary-text-color);
      stroke-width: 3.5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .picked .arrow {
      stroke: var(--color);
    }
    ha-icon {
      --mdc-icon-size: 28px;
      color: var(--secondary-text-color);
    }
    img {
      width: 52px;
      height: 41px;
      object-fit: contain;
    }
    /* Here the browser takes away the tint and the color of the border */
    @media (forced-colors: active) {
      .option.picked {
        --color: Highlight;
        border-color: Highlight;
        background: Highlight;
        color: HighlightText;
        forced-color-adjust: none;
      }
      .picked .picture,
      .picked ha-icon {
        fill: HighlightText;
        color: HighlightText;
      }
      .picked .arrow {
        stroke: HighlightText;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .option {
        transition: none;
      }
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-options": VisualCardsOptions;
  }
}
