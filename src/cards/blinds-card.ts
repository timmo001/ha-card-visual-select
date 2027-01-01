/**
 * `custom:blinds-card`: one card for one blind system, in three looks.
 *
 * @module
 */
import {
  mdiArrowCollapseHorizontal,
  mdiArrowDown,
  mdiArrowExpandHorizontal,
  mdiArrowUp,
  mdiStop,
} from "@mdi/js";
import {
  html,
  LitElement,
  nothing,
  svg,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import {
  checkSelect,
  themeColor,
  type SelectConfig,
} from "../controls/options";
import "../controls/options";
import { PendingPosition } from "../controls/settle";
import "../controls/slider";
import { slatTurn, STACK } from "../drawing/geometry";
import "../drawing/window";
import "../editor/blinds-card-editor";
import { firstBlinds } from "../editor/config";
import { loadFormParts } from "../editor/load";
import {
  inCardPicker,
  openMoreInfo,
  type HomeAssistant,
  type LovelaceCardConfig,
  type LovelaceGridOptions,
} from "../ha/types";
import {
  canStop,
  isAvailable,
  isMoving,
  partActions,
  partPosition,
  partState,
  runPart,
  setPartPosition,
  type CoverAction,
  type PartConfig,
  type Slats,
  type StackSide,
} from "../parts";
import { blindsCardStyles } from "./blinds-card-styles";
import {
  bareCard,
  hasTitle,
  type BackgroundConfig,
  type TitleConfig,
} from "./title";

export type Layout = "drawing" | "sliders" | "compact";

export interface BlindsCardConfig
  extends LovelaceCardConfig, BackgroundConfig, Omit<TitleConfig, "show_name"> {
  parts: PartConfig[];
  slats?: Slats;
  /** Where hanging slats gather when they're slid open. */
  stack_side?: StackSide;
  setting?: SelectConfig;
  setting_position?: "top" | "bottom";
  layout?: Layout;
  /** The covers' names. The card's own is there once it's written. */
  show_name?: boolean;
  show_position?: boolean;
  show_stop?: boolean;
  show_ticks?: boolean;
  color?: string;
}

interface PartView {
  config: PartConfig;
  name: string;
  available: boolean;
  /** Where Home Assistant says it is. */
  position?: number;
  /** Where it's being dragged or was asked to go, or else where it is. */
  wanted?: number;
  dragging: boolean;
  /** Always, not only on its way: a cover can say late, or never, that it moves. */
  stops: boolean;
  /** What it can do in place of going to a position. */
  actions?: CoverAction[];
}

const ACTIONS = {
  open: {
    label: "Open",
    tilt: mdiArrowUp,
    slide: mdiArrowExpandHorizontal,
  },
  stop: { label: "Stop", tilt: mdiStop, slide: mdiStop },
  close: {
    label: "Close",
    tilt: mdiArrowDown,
    slide: mdiArrowCollapseHorizontal,
  },
};

const LAYOUTS: Layout[] = ["drawing", "sliders", "compact"];
const TICKS = [5, 20, 35, 50, 65, 80, 95];

/** How far the knob on a drawing travels, of the drawing's height. */
const KNOB_TRAVEL = 0.68;

/** Only a name opens a cover's own page, the other place to stop it. */
const showsStop = (config?: BlindsCardConfig) =>
  config?.show_stop !== false || config.show_name === false;

@customElement("blinds-card")
export class BlindsCard extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  /** Set by the dashboard in the card editor: nothing is sent from there. */
  @property({ type: Boolean }) public preview = false;

  @state() private _config?: BlindsCardConfig;

  @state() private _drags: Record<string, number | undefined> = {};

  private _pending = new Map<string, PendingPosition>();

  public setConfig(config: BlindsCardConfig): void {
    if (!Array.isArray(config.parts)) {
      throw new Error("Set parts to a list of covers");
    }

    for (const part of config.parts) {
      if (!part?.entity?.startsWith("cover.")) {
        throw new Error("Every part needs a cover as its entity");
      }

      if (part.kind !== "tilt" && part.kind !== "slide") {
        throw new Error(`Set kind of ${part.entity} to tilt or slide`);
      }
    }

    if (config.layout && !LAYOUTS.includes(config.layout)) {
      throw new Error(`Set layout to one of ${LAYOUTS.join(", ")}`);
    }

    if (config.setting) {
      checkSelect(config.setting);
    }

    this._clearPending();
    this._pending = new Map(
      config.parts.map((part) => [
        part.entity,
        new PendingPosition(() => this.requestUpdate()),
      ])
    );
    this._config = config;
  }

  public getCardSize(): number {
    return this._config?.layout === "compact" ? 5 : 7;
  }

  public getGridOptions(): LovelaceGridOptions {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  public static async getConfigElement() {
    await loadFormParts();

    return document.createElement("blinds-card-editor");
  }

  public static getStubConfig(hass: HomeAssistant, unused: string[]) {
    return firstBlinds(hass, unused);
  }

  public override connectedCallback(): void {
    super.connectedCallback();
    this.preview ||= inCardPicker(this);
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._clearPending();
  }

  private _clearPending = () => {
    for (const pending of this._pending.values()) {
      pending.clear();
    }
  };

  protected override shouldUpdate(changed: PropertyValues<this>): boolean {
    const old = changed.get("hass");

    if (changed.size !== 1 || !old || !this._config) {
      return true;
    }

    const watched = this._config.parts.map(({ entity }) => entity);

    if (this._config.setting) {
      watched.push(this._config.setting.entity);
    }

    return (
      old.themes?.darkMode !== this.hass?.themes?.darkMode ||
      watched.some((id) => old.states[id] !== this.hass?.states[id])
    );
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("hass")) {
      return;
    }

    const old = changed.get("hass");

    for (const part of this._config?.parts ?? []) {
      const stateObj = this.hass?.states[part.entity];

      if (stateObj && stateObj !== old?.states[part.entity]) {
        this._pending
          .get(part.entity)
          ?.stateChanged(partPosition(part, stateObj), isMoving(stateObj));
      }
    }
  }

  private _view(hass: HomeAssistant, config: PartConfig): PartView {
    const stateObj = hass.states[config.entity];
    const available = isAvailable(stateObj);
    const position = partPosition(config, stateObj);
    const drag = this._drags[config.entity];
    const asked = this._pending.get(config.entity)?.value;
    const actions = partActions(config, stateObj);
    const stopShown = showsStop(this._config);

    return {
      config,
      name: config.name ?? stateObj?.attributes.friendly_name ?? config.entity,
      available,
      position,
      wanted: available ? (drag ?? asked ?? position) : undefined,
      dragging: drag !== undefined,
      actions: stopShown
        ? actions
        : actions?.filter((action) => action !== "stop"),
      stops: stopShown && canStop(config, stateObj),
    };
  }

  /** The slats gather on the right, so the curtain hangs from there. */
  private get _stacksRight() {
    return (
      this._config?.slats === "vertical" && this._config.stack_side === "right"
    );
  }

  protected override render() {
    const { hass, _config: config } = this;

    if (!config || !hass) {
      return nothing;
    }

    const layout = config.layout ?? "drawing";
    const parts = config.parts.map((part) => this._view(hass, part));
    const setting = this._renderSetting(hass, config);
    const settingLast = config.setting_position === "bottom";

    return html`<ha-card
      class=${classMap({
        [layout]: true,
        bare: config.background === "none",
        "no-stops": !showsStop(config),
      })}
      style=${config.color ? styleMap({ "--blinds-color": themeColor(config.color) }) : nothing}
      ?inert=${this.preview}
    >
      ${this._renderTitle(hass, config)} ${settingLast ? nothing : setting}
      ${parts.length ? nothing : html`<p>Add a cover in the editor.</p>`}
      ${
        layout === "drawing" && parts.length
          ? this._renderDrawing(config, parts)
          : nothing
      }
      ${
        layout === "sliders"
          ? html`<div class="columns">
              ${parts.map(
                (part) =>
                  html`<div class="column">
                    ${this._renderSlider(part, "y")} ${this._renderFoot(part)}
                  </div>`
              )}
            </div>`
          : nothing
      }
      ${
        layout === "compact"
          ? html`<div class="rows">
              ${parts.map(
                (part) =>
                  html`<div class="row">
                    ${this._renderFoot(part)} ${this._renderSlider(part, "x")}
                  </div>`
              )}
            </div>`
          : nothing
      }
      ${settingLast ? setting : nothing}
    </ha-card>`;
  }

  /** It's about several covers, so a press on it has nothing to open. */
  private _renderTitle(hass: HomeAssistant, config: BlindsCardConfig) {
    const title: TitleConfig = {
      name: config.name,
      show_name: Boolean(config.name),
      // A cover's own icon says open or closed, which is only true of that one
      icon: config.icon || `mdi:blinds-${config.slats ?? "horizontal"}`,
      show_icon: config.show_icon,
      tap_action: { action: "none" },
    };

    return hasTitle(title)
      ? html`<visual-cards-title
          .hass=${hass}
          .config=${title}
          .preview=${this.preview}
        ></visual-cards-title>`
      : nothing;
  }

  private _renderSetting(hass: HomeAssistant, config: BlindsCardConfig) {
    return config.setting
      ? html`<visual-cards-options
          .hass=${hass}
          .config=${config.setting}
          .parts=${config.parts}
          .slats=${config.slats ?? "horizontal"}
          .stackSide=${config.stack_side}
          .label=${
            hass.states[config.setting.entity]?.attributes.friendly_name ??
            config.setting.entity
          }
          .preview=${this.preview}
          @option-sent=${this._clearPending}
        ></visual-cards-options>`
      : nothing;
  }

  /** Hanging slats are one blind, however many motors it has. */
  private _renderDrawing(config: BlindsCardConfig, parts: PartView[]) {
    const dark = this.hass?.themes?.darkMode ?? false;

    if (config.slats === "vertical") {
      const slide = parts.find(({ config: { kind } }) => kind === "slide");
      const tilt = parts.find(({ config: { kind } }) => kind === "tilt");
      const unknown = parts.filter(({ position }) => position === undefined);
      const slideFoot = slide ? this._renderFoot(slide) : nothing;

      return html`<div class="door">
        <div class=${classMap({ pane: true, gone: unknown.length > 0 })}>
          <visual-cards-window
            slats="vertical"
            .stackSide=${this._stacksRight ? "right" : "left"}
            .slide=${this._drawn(slide) ?? 0}
            .tilt=${this._drawn(tilt) ?? 50}
            .dark=${dark}
          ></visual-cards-window>
          ${
            slide
              ? this._slider(
                  slide,
                  { axis: "x", relative: true, range: 1 - STACK },
                  html`${
                    slide.available
                      ? html`<div
                          class=${classMap({ grip: true, right: this._stacksRight })}
                          data-knob
                          style=${styleMap({
                            "--at": String(1 - (slide.wanted ?? 0) / 100),
                            "--stack": String(STACK),
                          })}
                        ></div>`
                      : nothing
                  }`,
                  "slide-area"
                )
              : nothing
          }
          ${
            unknown.length
              ? html`<div class="note">
                  ${unknown.map(
                    (part) =>
                      html`<span
                        >${part.name}:
                        ${part.available ? "no position" : this._stateOf(part)}</span
                      >`
                  )}
                </div>`
              : nothing
          }
        </div>
        ${
          slideFoot === nothing && !tilt
            ? nothing
            : html`<div class="row">
                ${slideFoot}
                ${
                  tilt
                    ? html`${this._renderFoot(tilt)}
                      ${this._renderSlider(tilt, "x")}`
                    : nothing
                }
              </div>`
        }
      </div>`;
    }

    return html`<div class="columns">
      ${parts.map(
        (part) =>
          html`<div class="column">
            <div
              class=${classMap({ pane: true, gone: part.position === undefined })}
            >
              <visual-cards-window
                slats="horizontal"
                .tilt=${this._drawn(part) ?? 50}
                .dark=${dark}
              ></visual-cards-window>
              ${this._slider(
                part,
                { axis: "y", relative: true, range: KNOB_TRAVEL },
                part.available
                  ? html`<div class="gauge">
                      <div
                        class="ball"
                        data-knob
                        style=${styleMap({ "--at": String((part.wanted ?? 50) / 100) })}
                      ></div>
                    </div>`
                  : nothing
              )}
            </div>
            ${this._renderFoot(part)}
          </div>`
      )}
    </div>`;
  }

  /** The drawing follows a finger, and otherwise shows the real blind. */
  private _drawn(part: PartView | undefined) {
    return part?.dragging ? part.wanted : part?.position;
  }

  private _slider(
    part: PartView,
    options: {
      axis: "x" | "y";
      relative?: boolean;
      range?: number;
    },
    content: TemplateResult | typeof nothing,
    className = ""
  ) {
    if (part.actions) {
      return this._renderActions(part, options.axis === "y");
    }

    const { entity } = part.config;

    return html`<visual-cards-slider
      class=${className}
      axis=${options.axis}
      .relative=${options.relative ?? false}
      .range=${options.range ?? 1}
      .reverse=${options.axis === "x" && part.config.kind === "slide" && !this._stacksRight}
      .value=${part.wanted}
      .label=${part.name}
      .disabled=${!part.available}
      @slider-moved=${(ev: CustomEvent<{ value?: number }>) => {
        this._drags = { ...this._drags, [entity]: ev.detail.value };
      }}
      @value-changed=${(ev: CustomEvent<{ value: number }>) =>
        this._set(part, ev.detail.value)}
      >${content}</visual-cards-slider
    >`;
  }

  private _renderActions(
    { actions = [], config, name }: PartView,
    upright: boolean
  ) {
    return html`<div class=${classMap({ actions: true, upright })}>
      ${actions.map(
        (action) =>
          html`<button
            type="button"
            ?data-always=${action === "stop"}
            aria-label=${`${ACTIONS[action].label} ${name}`}
            @click=${() => this._run(config, action)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d=${ACTIONS[action][config.kind]}></path>
            </svg>
          </button>`
      )}
    </div>`;
  }

  private _renderSlider(part: PartView, axis: "x" | "y") {
    const { kind } = part.config;
    const value = part.wanted;
    const upright = axis === "y";
    const right = !upright && this._stacksRight;

    // Sideways, the bar is the curtain: it hangs from the side it gathers on
    const at =
      value === undefined
        ? undefined
        : (kind === "slide" && !upright && !right ? 100 - value : value) / 100;

    return this._slider(
      part,
      { axis },
      html`<div
        class=${classMap({ track: true, upright, right, [kind]: true })}
        style=${at === undefined ? nothing : styleMap({ "--at": String(at) })}
      >
        ${kind === "tilt" && this._config?.show_ticks !== false ? this._renderTicks(upright) : nothing}
        ${
          at === undefined
            ? nothing
            : html`${kind === "slide" ? html`<div class="bar"></div>` : nothing}
                <div class="knob" data-knob><div class="handle"></div></div>`
        }
      </div>`,
      "slider"
    );
  }

  /** A slat's end at each angle along the way, as the scale. */
  private _renderTicks(upright: boolean) {
    const vertical = this._config?.slats === "vertical";

    return html`<div class="ticks">
      ${(upright ? [...TICKS].reverse() : TICKS).map((position) => {
        const angle = slatTurn(position) * 75 + (vertical ? 90 : 0);

        return svg`<svg viewBox="-9 -9 18 18" aria-hidden="true">
          <line x1="-7" x2="7" transform="rotate(${angle})"></line>
        </svg>`;
      })}
    </div>`;
  }

  private _stateOf({ config }: PartView): string {
    const stateObj = this.hass?.states[config.entity];

    return stateObj && this.hass
      ? this.hass.formatEntityState(stateObj, partState(config, stateObj))
      : "Not found";
  }

  private _renderFoot(part: PartView) {
    const { entity } = part.config;
    const named = this._config?.show_name !== false;
    const stops = part.stops && !part.actions;

    // A word in its place says why there's no position, so that stays
    const value =
      part.wanted === undefined
        ? this._stateOf(part)
        : this._config?.show_position === false
          ? nothing
          : `${part.wanted}%`;

    if (!named && !stops && value === nothing) {
      return nothing;
    }

    return html`<div class="foot">
      ${
        named
          ? html`<button
              type="button"
              class="name"
              @click=${() => openMoreInfo(this, entity)}
            >
              ${part.name}
            </button>`
          : nothing
      }
      ${
        stops
          ? html`<button
              type="button"
              class="stop"
              data-always
              aria-label=${`Stop ${part.name}`}
              @click=${() => this._run(part.config, "stop")}
            >
              <svg viewBox="0 0 10 10" aria-hidden="true">
                <rect width="10" height="10" rx="2"></rect></svg
              >${value}
            </button>`
          : value === nothing
            ? nothing
            : html`<span class="value">${value}</span>`
      }
    </div>`;
  }

  private _set(part: PartView, value: number) {
    const { entity } = part.config;
    this._drags = { ...this._drags, [entity]: undefined };
    const pending = this._pending.get(entity);

    if (!this.hass || !pending || this.preview) {
      return;
    }

    const there = pending.value === undefined && value === part.position;

    if (there || pending.isRepeat(value)) {
      return;
    }

    pending.ask(value, part.position);
    setPartPosition(this.hass, part.config, value).catch(() => pending.clear());
  }

  private _run(config: PartConfig, action: CoverAction) {
    if (this.hass && !this.preview) {
      this._pending.get(config.entity)?.clear();
      // The dashboard shows its own message when an action fails
      runPart(this.hass, config, action).catch(() => undefined);
    }
  }

  static override styles = [blindsCardStyles, bareCard];
}

declare global {
  interface HTMLElementTagNameMap {
    "blinds-card": BlindsCard;
  }
}
