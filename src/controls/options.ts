/**
 * The options of a select as boxes with pictures: one radio group, used by
 * both cards.
 *
 * @module
 */
import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import {
  customElement,
  property,
  query,
  queryAll,
  state,
} from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import { settingPicture } from "../drawing/picture";
import { runAction, type ActionConfig, type HomeAssistant } from "../ha/types";
import { isAvailable, type PartConfig, type Slats } from "../parts";
import { PendingPick } from "./settle";
import { fadeRow, showInRow, Swipe } from "./swipe";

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

export type SelectLayout = "grid" | "row" | "list" | "chips";

export type PictureSize = "small" | "medium" | "large";

export interface SelectConfig {
  entity: string;
  options?: OptionConfig[];
  layout?: SelectLayout;
  /** For the grid and the list. */
  columns?: number;
  show_label?: boolean;
  show_picture?: boolean;
  picture_size?: PictureSize;
  /** Of the picked option. An option's own color wins. */
  color?: string;
  selected_tap_action?: ActionConfig;
}

/** The narrowest an option gets, by the size of its picture. */
const LEAST_WIDTH = { small: 76, medium: 76, large: 98 };
const LEAST_LIST_WIDTH = { small: 150, medium: 160, large: 178 };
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

export const hasPicture = ({ picture, image, icon }: OptionConfig) =>
  Boolean(picture ?? image ?? icon);

interface Look {
  layout: SelectLayout;
  labels: boolean;
  pictures: boolean;
  size: PictureSize;
}

/** How a select is shown, with the defaults filled in. */
export const lookOf = ({
  layout,
  show_label,
  show_picture,
  picture_size,
}: SelectConfig): Look => ({
  layout:
    layout === "row" || layout === "list" || layout === "chips"
      ? layout
      : "grid",
  labels: show_label !== false,
  pictures: show_picture !== false,
  size:
    picture_size === "small" || picture_size === "large"
      ? picture_size
      : "medium",
});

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
 * rows look better than one long and one short. In a list, `most` gives way to
 * the names, which need the width.
 */
const columnRules = (
  count: number,
  { layout, labels, pictures, size }: Look,
  most?: number
) => {
  const list = layout === "list";

  if (most && !list) {
    return `.group { --columns: ${Math.max(1, Math.min(count, most))} }`;
  }

  const widths = list && labels ? LEAST_LIST_WIDTH : LEAST_WIDTH;
  const least = widths[pictures ? size : "medium"];

  return Array.from({ length: Math.min(count, most || count) }, (_, index) => {
    const fit = index + 1;
    const width = fit * least + index * GAP;
    const columns = most ? fit : Math.ceil(count / Math.ceil(count / fit));

    return `@container (min-width: ${width}px) {
      .group { --columns: ${columns} }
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

  @query(".row") private _row!: HTMLElement | null;

  /** Where the arrow keys are: focused, not picked. */
  @state() private _focused?: string;

  private _pending = new PendingPick(() => this.requestUpdate());

  private _swipe = new Swipe();

  private _resized = new ResizeObserver(() => this._placeRow());

  /** The row has been scrolled to the picked option, which it is once. */
  private _placed = false;

  public override connectedCallback(): void {
    super.connectedCallback();

    // Back in the page, the row starts at its first option again
    this.requestUpdate();
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._focused = undefined;
    this._pending.clear();
    this._resized.disconnect();
    this._placed = false;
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

  protected override updated(changed: PropertyValues<this>): void {
    if (changed.has("config")) {
      this._placed = false;
    }

    this._resized.disconnect();

    if (this._row && this.isConnected) {
      // Which also tells its first size
      this._resized.observe(this._row);
    }
  }

  private _placeRow() {
    const row = this._row;

    if (!row?.clientWidth) {
      return;
    }

    const picked = [...this._buttons].find((button) =>
      button.classList.contains("picked")
    );

    if (picked && !this._placed) {
      this._placed = true;
      showInRow(row, picked);
    }

    fadeRow(row);
  }

  private _scrolled = () => {
    if (this._row) {
      fadeRow(this._row);
    }
  };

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

    const { color, columns } = this.config;
    const look = lookOf(this.config);
    const row = look.layout === "row";

    return html`<style>
        ${columnRules(options.length, look, columns)}
      </style>
      <div
        class=${`group ${look.layout} ${look.size} ${look.labels ? "" : "unnamed"} ${look.pictures ? "" : "bare"}`}
        style=${color ? styleMap({ "--option-color": themeColor(color) }) : nothing}
        tabindex=${row ? -1 : nothing}
        role="radiogroup"
        aria-label=${this.label}
        aria-disabled=${disabled}
        @keydown=${this._keyDown}
        @focusin=${this._focusIn}
        @focusout=${this._focusOut}
        @scroll=${row ? this._scrolled : nothing}
        @pointerdown=${row ? this._swipe.down : nothing}
        @pointermove=${row ? this._swipe.move : nothing}
        @pointerup=${row ? this._swipe.up : nothing}
        @pointercancel=${row ? this._swipe.up : nothing}
        @click=${row ? this._swipe.click : nothing}
        @dragstart=${row ? this._noDrag : nothing}
      >
        ${options.map((option) =>
          this._renderOption(
            option,
            look,
            option.option === picked,
            option.option === reachable,
            disabled
          )
        )}
      </div>`;
  }

  private _renderOption(
    config: OptionConfig,
    look: Look,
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

    const pictured = look.pictures && hasPicture(config);
    const labelled = look.labels || !pictured;

    return html`<button
      type="button"
      role="radio"
      class=${classMap({ option: true, picked })}
      style=${config.color ? styleMap({ "--option-color": themeColor(config.color) }) : nothing}
      aria-label=${labelled ? nothing : label}
      aria-checked=${picked}
      tabindex=${reachable ? 0 : -1}
      ?disabled=${disabled}
      data-option=${config.option}
      @click=${this._click}
    >
      ${pictured ? this._renderPicture(config) : nothing}
      ${labelled ? html`<span class="label">${label}</span>` : nothing}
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

  /** An image would be dragged in place of the row. */
  private _noDrag = (ev: Event) => ev.preventDefault();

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

    if (this._row) {
      showInRow(this._row, next);
    }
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
      width: var(--picture-width, 52px);
      max-width: calc(100% - 16px);
      height: var(--picture-height, 41px);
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
      --mdc-icon-size: var(--icon-size, 28px);
      color: var(--secondary-text-color);
    }
    img {
      width: var(--picture-width, 52px);
      height: var(--picture-height, 41px);
      object-fit: contain;
    }
    .small {
      --picture-width: 40px;
      --picture-height: 31px;
      --icon-size: 22px;
    }
    .large {
      --picture-width: 72px;
      --picture-height: 57px;
      --icon-size: 40px;
    }

    /* One line that scrolls sideways, with room for the focus ring */
    .row {
      --fade-left: 0px;
      --fade-right: 0px;
      display: flex;
      margin: -4px;
      padding: 4px;
      overflow: auto hidden;
      scroll-padding-inline: 40px;
      scrollbar-width: none;
      overscroll-behavior-x: contain;
      outline: none;
      user-select: none;
      mask-image: linear-gradient(
        to right,
        transparent,
        #000 var(--fade-left),
        #000 calc(100% - var(--fade-right)),
        transparent
      );
    }
    .row.more-left {
      --fade-left: min(36px, 12%);
    }
    .row.more-right {
      --fade-right: min(36px, 12%);
    }
    .row .option {
      flex: none;
      width: max-content;
      min-width: 76px;
      max-width: 120px;
    }
    .row.large .option {
      min-width: 88px;
    }
    .row .picture,
    .chips .picture {
      max-width: none;
    }

    /* The picture beside the name */
    .list {
      --picture-width: 44px;
      --picture-height: 35px;
      grid-auto-rows: auto;
    }
    .list.small {
      --picture-width: 34px;
      --picture-height: 27px;
    }
    .list.large {
      --picture-width: 61px;
      --picture-height: 48px;
      --icon-size: 34px;
    }
    .list .option {
      flex-direction: row;
      justify-content: flex-start;
      gap: 12px;
      min-height: 52px;
      padding: 6px 12px 6px 8px;
    }
    .list .label {
      min-width: 0;
      font-size: var(--ha-font-size-m, 14px);
      text-align: start;
      text-wrap: wrap;
    }
    .list ha-icon {
      display: flex;
      flex: none;
      justify-content: center;
      width: var(--picture-width);
    }
    .list img,
    .chips img {
      flex: none;
    }
    .list.unnamed .option {
      justify-content: center;
      padding-inline: 8px;
    }

    /* No room beside the picture: the name goes under it */
    @container (max-width: 149px) {
      .list .option {
        flex-direction: column;
        justify-content: center;
        gap: 6px;
        padding: 10px 4px 8px;
      }
      .list .label {
        text-align: center;
      }
    }

    /* Small, and as wide as their names */
    .chips {
      --picture-width: 31px;
      --picture-height: 24px;
      --icon-size: 20px;
      display: flex;
      flex-wrap: wrap;
    }
    .chips .option {
      flex-direction: row;
      min-width: 44px;
      max-width: 100%;
      min-height: 36px;
      padding: 4px 12px 4px 8px;
      border-radius: 18px;
    }
    .chips .label {
      min-width: 0;
    }
    .chips.unnamed .option {
      padding-inline: 8px;
    }
    .list.bare .option,
    .chips.bare .option {
      padding-inline: 12px;
    }

    @container (max-width: 89px) {
      .chips .option {
        flex-direction: column;
        gap: 2px;
        width: 100%;
        padding-inline: 4px;
      }
    }

    /* For a finger, 44 px. A chip's reaches past what's drawn */
    @media (any-pointer: coarse) {
      .option,
      .row .option,
      .unnamed .option,
      .bare .option {
        min-height: 44px;
      }
      .chips {
        margin-top: 4px;
      }
      .chips .option {
        min-height: 36px;
      }
      .chips .option::before {
        content: "";
        position: absolute;
        inset: -5px 0;
      }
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
