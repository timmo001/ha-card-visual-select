/**
 * The options of a select as boxes with pictures: one radio group, used by
 * both cards and the tile feature. It can close to the picked option, and then
 * opens in place or over the page.
 *
 * @module
 */
import { mdiChevronDown, mdiChevronUp, mdiClose, mdiMenuDown } from "@mdi/js";
import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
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
import {
  around,
  doesSomething,
  inPreview,
  runAction,
  type ActionConfig,
  type HomeAssistant,
} from "../ha/types";
import {
  isAvailable,
  type PartConfig,
  type Slats,
  type StackSide,
} from "../parts";
import { closeEntry, openEntry } from "./back";
import { conditionsHold, type Condition } from "./conditions";
import {
  fetchHistory,
  historyDays,
  needsHistory,
  sorted,
  sortOf,
  usageOf,
  withSeen,
  type Past,
  type Sort,
} from "./order";
import { hasParts, VisualCardsOver } from "./over";
import { Press, type PressKind } from "./press";
import { asksFirst, questionText, type Confirmation } from "./question";
import { restPresses } from "./rest";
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
  /** Only shows while these hold. */
  visibility?: Condition | Condition[];
  /** Default: the select's. */
  confirmation?: Confirmation;
}

export type SelectLayout = "grid" | "row" | "list" | "chips";

export type PictureSize = "small" | "medium" | "large";

export type ExpandMode = "inline" | "dialog";

export interface SelectConfig {
  entity: string;
  options?: OptionConfig[];
  /** Whether the entity's options that `options` doesn't name show too. */
  show_unlisted?: boolean;
  sort?: Sort;
  /** The picked option leads. */
  selected_first?: boolean;
  /** How far back the history counts. */
  history_days?: number;
  layout?: SelectLayout;
  /** For the grid and the list. */
  columns?: number;
  show_label?: boolean;
  show_picture?: boolean;
  picture_size?: PictureSize;
  /** Of the picked option. An option's own color wins. */
  color?: string;
  /** Pictures keep their color when they're not picked. */
  color_unselected?: boolean;
  selected_tap_action?: ActionConfig;
  /** Neither of these ever picks. */
  option_hold_action?: ActionConfig;
  option_double_tap_action?: ActionConfig;
  /** Asks before a pick is sent. */
  confirmation?: Confirmation;
  /** Closes to the picked option. */
  expandable?: boolean;
  expand_mode?: ExpandMode;
  close_on_select?: boolean;
  /** The page doesn't scroll while the popover is open. */
  lock_scroll?: boolean;
  /** Starts open, in place. */
  expanded?: boolean;
  /** How many of the first options stay when it's closed. */
  collapsed_count?: number;
}

/** The narrowest an option gets, by the size of its picture. */
const LEAST_WIDTH = { small: 76, medium: 76, large: 98 };
const LEAST_LIST_WIDTH = { small: 150, medium: 160, large: 178 };
const GAP = 8;

/** The longest options wait for the history that puts them in order. */
const LONGEST_WAIT = 1000;

export const isSelect = (entity: string | undefined) =>
  /^(input_)?select\./.test(entity ?? "");

/** Throws what the dashboard shows in place of the card, as below. */
export const checkOptions = (config: Partial<SelectConfig> | undefined) => {
  const options = config?.options ?? [];

  if (!Array.isArray(options)) {
    throw new Error("Set options to a list");
  }

  if (options.some((option) => !option?.option)) {
    throw new Error("Every item of options needs an option");
  }
};

export const checkSelect = (config: Partial<SelectConfig> | undefined) => {
  if (!isSelect(config?.entity)) {
    throw new Error("Set entity to a select or input_select");
  }

  checkOptions(config);
};

/**
 * The options named in the config first, then the rest of the entity's: the
 * custom order. `picked` shows also when it's one of a rest that doesn't.
 */
export const orderedOptions = (
  { options = [], show_unlisted }: Partial<SelectConfig>,
  available: string[] = [],
  picked?: string
): OptionConfig[] => [
  ...options.filter(
    ({ option, hidden }) => !hidden && available.includes(option)
  ),
  ...available.flatMap((name) =>
    options.some(({ option }) => option === name) ||
    (show_unlisted === false && name !== picked)
      ? []
      : [{ option: name }]
  ),
];

export const hasPicture = ({ picture, image, icon }: OptionConfig) =>
  Boolean(picture ?? image ?? icon);

interface Look {
  /** One line as high as a tile's row, that scrolls sideways. */
  line?: boolean;
  layout: SelectLayout;
  labels: boolean;
  pictures: boolean;
  size: PictureSize;
}

/**
 * A tile has one low row for each feature, which fits chips. Opened over the
 * page there's room for a grid.
 */
export const defaultLayout = (
  { expandable }: SelectConfig,
  tile = false
): SelectLayout => (tile && !expandable ? "chips" : "grid");

/** How a select is shown, with the defaults filled in. */
export const lookOf = (config: SelectConfig, tile = false): Look => {
  const { layout, show_label, show_picture, picture_size } = config;

  return {
    layout:
      layout === "grid" ||
      layout === "row" ||
      layout === "list" ||
      layout === "chips"
        ? layout
        : defaultLayout(config, tile),
    labels: show_label !== false,
    pictures: show_picture !== false,
    size:
      picture_size === "small" || picture_size === "large"
        ? picture_size
        : "medium",
  };
};

export const expandMode = (
  { expand_mode }: SelectConfig,
  tile = false
): ExpandMode =>
  expand_mode === "inline" || expand_mode === "dialog"
    ? expand_mode
    : tile
      ? "dialog"
      : "inline";

/** The first options that stay when it's closed. */
const firstCount = ({ collapsed_count }: SelectConfig) =>
  Math.max(0, Math.floor(Number(collapsed_count) || 0));

/** With all of its options there when it's closed, nothing is left to open. */
export const canOpen = (config: SelectConfig, count: number) =>
  config.expandable === true && firstCount(config) < count;

/** Whether a tile's one row is enough for it. */
export const fitsTileRow = (config: SelectConfig) => {
  const { layout, labels, pictures } = lookOf(config, true);

  if (config.expandable && expandMode(config, true) === "inline") {
    return false;
  }

  return (
    layout === "chips" ||
    ((layout === "grid" || layout === "row") && !labels && pictures) ||
    (config.expandable === true && !firstCount(config))
  );
};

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
  most?: number,
  group = ".group",
  narrowest = LEAST_WIDTH[pictures ? size : "medium"]
) => {
  const list = layout === "list";

  if (most && !list) {
    return `${group} { --columns: ${Math.max(1, Math.min(count, most))} }`;
  }

  const least =
    list && labels ? LEAST_LIST_WIDTH[pictures ? size : "medium"] : narrowest;

  return Array.from({ length: Math.min(count, most || count) }, (_, index) => {
    const fit = index + 1;
    const width = fit * least + index * GAP;
    const columns = most ? fit : Math.ceil(count / Math.ceil(count / fit));

    return `@container (min-width: ${width}px) {
      ${group} { --columns: ${columns} }
    }`;
  }).join("\n");
};

export const themeColor = (color: string) =>
  /^[a-z-]+$/.test(color) ? `var(--${color}-color, ${color})` : color;

/** Home Assistant's own tile is up to 2 px too high for its rows. */
const ROUNDING = 4;

/** The narrowest picture without a name in a tile, for a finger. */
const LEAST_TILE_WIDTH = 44;

const inside = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll(selector)].filter(
    (element) => element instanceof HTMLElement
  );

const drawIcon = (path: string) =>
  html`<svg class="sign" viewBox="0 0 24 24" aria-hidden="true">
    <path d=${path} />
  </svg>`;

@customElement("visual-cards-options")
export class VisualCardsOptions extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public config!: SelectConfig;

  @property({ attribute: false }) public parts: PartConfig[] = [];

  @property() public slats: Slats = "horizontal";

  @property({ attribute: false }) public stackSide?: StackSide;

  @property() public label = "";

  /** Shown in the card editor: nothing is sent from there. */
  @property({ type: Boolean }) public preview = false;

  /** In a tile, which gives it one row of 42 px. */
  @property({ type: Boolean }) public tile = false;

  /** The card's title is in the slot, and goes in one line with the arrow. */
  @property({ type: Boolean }) public titled = false;

  @queryAll(".sideways") private _rows!: NodeListOf<HTMLElement>;

  /** What's open over the page. An older Home Assistant gets the dialog. */
  @query("dialog.opened, visual-cards-over") private _overlay!:
    HTMLDialogElement | VisualCardsOver | null;

  /** Opens in Home Assistant's own parts. Decided each time it opens. */
  private _inParts = false;

  /** Where the arrow keys are: focused, not picked. */
  @state() private _focused?: string;

  @state() private _open = false;

  /**
   * The size of the card around it when this didn't fit in. Until that changes
   * it's one line in a tile, and opens over the page.
   */
  @state() private _tooLowAt?: string;

  /** The option that waits for a yes. Until then it isn't picked. */
  @state() private _asking?: string;

  /** What's open over the page has its entry in the browser's history. */
  private _entered = false;

  /** Opened by a person, not by the config. */
  private _byPerson = false;

  /** Just opened or closed, by a pointer or by the keyboard. */
  private _turned?: "pointer" | "keyboard" | "escape" | "gone";

  private _pressedOutside = false;

  /**
   * The options as they were last worked out, which is only done when they're
   * drawn or opened: they never move while they're on screen.
   */
  private _shown?: OptionConfig[];

  /** How many there were then: more of them would change the columns. */
  private _drawnCount = 0;

  /** The entity's options so far: another one is new. */
  private _known: string[] = [];

  /** Nobody has seen them yet, so they can still change. */
  private _unseen = false;

  /** Options came on screen under a finger, not by opening. */
  private _appeared = false;

  /** Running while the options wait for the history. */
  @state() private _waiting?: ReturnType<typeof setTimeout>;

  private _history?: Past[];

  /** What changed since, which the history gets a while later. */
  private _seen: Past[] = [];

  private _lastChanged?: string;

  private _fetching = false;

  private _fetchAgain = false;

  private _pending = new PendingPick(() => this.requestUpdate());

  private _swipe = new Swipe();

  private _press = new Press(
    () => ({
      hold: !this._previewing && doesSomething(this.config.option_hold_action),
      doubleTap:
        !this._previewing &&
        doesSomething(this.config.option_double_tap_action),
    }),
    (kind, target, ev) => this._pressed(kind, target, ev)
  );

  private _resized = new ResizeObserver(() => {
    this._rows.forEach((row) => this._placeRow(row));
    this._fit();
  });

  /** The rows that were scrolled to the picked option, which happens once. */
  private _placed = new WeakSet<HTMLElement>();

  public override connectedCallback(): void {
    super.connectedCallback();

    // Back in the page, the row starts at its first option again, and the
    // options are worked out again
    this.requestUpdate();

    if (this.hasUpdated) {
      this._start();
    }
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._focused = undefined;
    this._pending.clear();
    this._press.clear();
    this._asking = undefined;
    this._entered = false;
    this._resized.disconnect();
    this._placed = new WeakSet();
    this._open = false;
    this._turned = undefined;
    this._tooLowAt = undefined;
    this._shown = undefined;
    this._appeared = false;
    this._stopWaiting();
    void closeEntry(this._back);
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

    if (changed.has("config")) {
      this._configChanged(changed.get("config"));
    }

    const isNew = this._see();
    const drawn = this._arrange();

    if (needsHistory(this.config) && (isNew || drawn)) {
      void this._fetch();
    }

    if (this._byPerson && !this._canOpen) {
      // Back again, it would open by itself
      this._open = false;
    }

    if (
      this._asking !== undefined &&
      (this._asking === this._picked || !this._canPick(this._asking))
    ) {
      this._stopAsking();
    }
  }

  /** The options below the question come under the finger again. */
  private _stopAsking() {
    this._asking = undefined;
    this._appeared = true;
  }

  private _configChanged(old?: SelectConfig) {
    this._placed = new WeakSet();
    this._tooLowAt = undefined;
    this._shown = undefined;
    this._stopWaiting();
    this._press.clear();

    if (this._asking !== undefined) {
      this._stopAsking();
    }

    if (old?.entity !== this.config.entity) {
      this._history = undefined;
      this._seen = [];
      this._lastChanged = undefined;
    }

    if (
      old?.entity !== this.config.entity ||
      old.expandable !== this.config.expandable ||
      old.expanded !== this.config.expanded ||
      old.expand_mode !== this.config.expand_mode
    ) {
      this._start();
    }
  }

  /** Whether the state changed since the last time. */
  private _see() {
    const stateObj = this._stateObj;

    if (!stateObj || stateObj.last_changed === this._lastChanged) {
      return false;
    }

    this._lastChanged = stateObj.last_changed;

    if (needsHistory(this.config)) {
      this._seen.push({
        state: stateObj.state,
        at: Date.parse(stateObj.last_changed) / 1000,
      });
    }

    return true;
  }

  /** One at a time: what changes meanwhile asks again. */
  private async _fetch() {
    this._fetchAgain = true;

    if (this._fetching) {
      return;
    }

    this._fetching = true;

    while (this._fetchAgain) {
      this._fetchAgain = false;
      const { entity } = this.config;

      try {
        // The next one has to wait for this one
        // oxlint-disable-next-line no-await-in-loop
        const history = await fetchHistory(
          this.hass,
          entity,
          historyDays(this.config)
        );

        if (entity === this.config.entity) {
          this._history = history;
          this._seen = withSeen(history, this._seen).slice(history.length);
        }
      } catch {
        // Without the history, the custom order is as good as it gets
      }
    }

    this._fetching = false;

    if (this._waiting !== undefined) {
      this._waited();
    } else if (this.isConnected && this._previewing) {
      this._workOut();
      this.requestUpdate();
    }
  }

  /** The history is there, or took too long. */
  private _waited = () => {
    this._stopWaiting();

    if (this._stateObj) {
      this._workOut();
      this._appeared = this._listed && this._options.length > 0;
      this._placed = new WeakSet();
    }
  };

  private _stopWaiting() {
    clearTimeout(this._waiting);
    this._waiting = undefined;
  }

  private get _previewing() {
    return this.preview || (this.tile && inPreview(this));
  }

  /** Whether some of the options are on screen, not only the picked one. */
  private get _listed() {
    return !this.config.expandable || this._open || firstCount(this.config) > 0;
  }

  private get _picked() {
    const stateObj = this._stateObj;

    return isAvailable(stateObj)
      ? (this._pending.option ?? stateObj.state)
      : undefined;
  }

  /** Not while the entity is unavailable, and not once the option is gone. */
  private _canPick(option: string) {
    return isAvailable(this._stateObj) && !this._isGone(option);
  }

  private _isGone(option: string) {
    const available = this._available;

    return available.length > 0 && !available.includes(option);
  }

  /** The entity's options. An unavailable one can be without them. */
  private get _available(): string[] {
    return this._stateObj?.attributes.options ?? [];
  }

  /** The options that may show now, in the custom order. */
  private get _candidates() {
    const { config, hass } = this;
    const available = this._available;
    const picked = this._picked;

    return orderedOptions(
      config,
      available.length || isAvailable(this._stateObj)
        ? available
        : config.options?.map(({ option }) => option),
      picked
    ).filter(
      ({ option, visibility }) =>
        option === picked || conditionsHold(hass, visibility, config.entity)
    );
  }

  /** Which options show, and in what order. */
  private _workOut() {
    const { config, hass } = this;
    const picked = this._picked;
    const available = this._available;

    const options = sorted(this._candidates, sortOf(config), {
      available,
      usage: this._history?.length
        ? usageOf(withSeen(this._history, this._seen))
        : undefined,
      nameOf: (option) => this._name(option),
      language: hass.locale?.language,
    });

    this._shown = config.selected_first
      ? [
          ...options.filter(({ option }) => option === picked),
          ...options.filter(({ option }) => option !== picked),
        ]
      : options;
    this._drawnCount = options.length;
    this._known = available;
  }

  /**
   * Keeps the options where they are, unless there's nothing to keep. Says
   * whether they were drawn.
   */
  private _arrange(): boolean {
    if (!this._stateObj) {
      this._shown = undefined;
      this._stopWaiting();

      return false;
    }

    if (this._waiting !== undefined) {
      return false;
    }

    const shown = this._shown;
    const available = this._available;

    if (!shown) {
      return this._draw(false);
    }

    if (this._unseen || !this._listed) {
      this._workOut();

      return false;
    }

    // Unavailable, it can lose its list for a while
    if (!available.length && !isAvailable(this._stateObj)) {
      if (
        !this.config.options?.some((configured) =>
          shown.some(({ option }) => option === configured.option)
        )
      ) {
        this._workOut();
      }

      return false;
    }

    if (
      !shown.some(({ option }) => available.includes(option)) ||
      // Until now it was a guess
      (!this._known.length && available.length)
    ) {
      return this._draw(true);
    }

    const added = this._candidates.filter(
      ({ option }) =>
        !shown.some((other) => other.option === option) &&
        (option === this._picked || !this._known.includes(option))
    );

    if (added.length) {
      this._shown = [...shown, ...added];
      this._appeared =
        !this._previewing &&
        (this._open || !canOpen(this.config, this._shown.length));
    }

    this._known = available;

    return false;
  }

  /** `again` when other options were on screen until now. */
  private _draw(again: boolean) {
    if (
      needsHistory(this.config) &&
      this._listed &&
      this._available.length &&
      !this._previewing
    ) {
      this._shown = undefined;
      this._waiting = setTimeout(this._waited, LONGEST_WAIT);

      return true;
    }

    this._workOut();
    this._appeared = again && this._options.length > 0 && !this._previewing;

    if (!again) {
      this._unseen = true;
      requestAnimationFrame(() => {
        this._unseen = false;
      });
    }

    return true;
  }

  /** Never over the page: that only opens for a person. */
  private _start() {
    this._byPerson = false;
    this._open =
      this.config.expandable === true &&
      this.config.expanded === true &&
      expandMode(this.config, this.tile) === "inline";
  }

  /** Over the page also when there's no room to open in place. */
  private get _over() {
    return (
      expandMode(this.config, this.tile) === "dialog" ||
      this._tooLowAt !== undefined
    );
  }

  protected override updated(): void {
    this._resized.disconnect();

    if (!this.isConnected) {
      return;
    }

    // Which also tells their first size
    this._rows.forEach((row) => this._resized.observe(row));

    if (this.tile || (this.config.expandable && this._open)) {
      const card = this._card;

      if (card) {
        this._resized.observe(card);
      }

      if (this._fit()) {
        return;
      }
    }

    const overlay = this._overlay;

    if (overlay instanceof HTMLDialogElement && !overlay.open) {
      overlay.showModal();
    }

    if (!overlay && this._asking === undefined) {
      this._entered = false;
      void closeEntry(this._back);
    } else if (!this._entered) {
      this._entered = true;
      openEntry(this._back);
    }

    if (this._turned) {
      // No finger is on what Escape uncovers
      if (this._turned !== "escape") {
        restPresses(
          inside(
            this.renderRoot,
            this._appeared ? ".group" : ".opened .group"
          )[0]
        );
      }

      // Home Assistant's part says when it's there
      if (!(overlay instanceof VisualCardsOver)) {
        this._moveFocus(this._turned === "pointer");
      }

      this._turned = undefined;
    } else if (this._appeared) {
      restPresses(
        inside(this.renderRoot, ".opened .group")[0] ??
          inside(this.renderRoot, ".group")[0]
      );
    }

    this._appeared = false;
  }

  private get _card() {
    return around(this).find(({ localName }) => localName === "ha-card");
  }

  /**
   * A card with a fixed height would let this spill onto the card below. Says
   * whether it has to be drawn another way.
   */
  private _fit(): boolean {
    const card = this._card;
    const inPlace = this._open && !this._over;

    if (!card?.clientHeight || !(this.tile || inPlace || this._tooLowAt)) {
      return false;
    }

    const size = `${card.clientWidth} ${card.clientHeight}`;

    if (this._tooLowAt !== undefined) {
      // Not while it's open: it would jump from over the page into it
      if (this._tooLowAt !== size && !this._open) {
        this._tooLowAt = undefined;
      }

      return this._tooLowAt === undefined;
    }

    if (card.scrollHeight <= card.clientHeight + ROUNDING) {
      return false;
    }

    this._tooLowAt = size;

    if (!this._byPerson) {
      this._open = false;
    }

    return true;
  }

  private _turn(open: boolean, ev?: Event) {
    if (this.preview || open === this._open || !this._canOpen) {
      return;
    }

    if (open && !this.tile) {
      // Perhaps there's room by now
      this._tooLowAt = undefined;
    }

    this._open = open;
    this._byPerson = open;

    if (open) {
      this._inParts = hasParts();
      this._stopWaiting();
      this._workOut();
      // With nothing more to open, they come in place of what was there
      this._appeared = !this._canOpen;
    }

    this._turned =
      ev instanceof MouseEvent
        ? ev.detail
          ? "pointer"
          : "keyboard"
        : // The keys that open and close click a button, but for this one
          ev
          ? "escape"
          : "keyboard";
  }

  private _overShown = () => {
    restPresses(inside(this.renderRoot, ".opened .group")[0]);
    this._moveFocus(false);
  };

  /** To the picked option, or back to what opened it. */
  private _moveFocus(byPointer: boolean) {
    const find = (selector: string) => inside(this.renderRoot, selector)[0];

    if (!this._open) {
      // The page stays where it was scrolled to
      find(".opener")?.focus({ preventScroll: this._turned === "gone" });

      return;
    }

    const target =
      find(".opened .picked") ??
      find('.opened [role="radio"][tabindex="0"]:not(:disabled)') ??
      find(".closer");

    // A finger is on the page: only what opens over it may scroll
    target?.focus({ preventScroll: byPointer && !this._overlay });

    const row = target?.closest(".sideways");

    if (row instanceof HTMLElement) {
      this._placeRow(row);
    }
  }

  private _placeRow(row: HTMLElement) {
    if (!row.clientWidth) {
      return;
    }

    const picked = inside(row, ".picked")[0];

    if (picked && !this._placed.has(row)) {
      this._placed.add(row);
      showInRow(row, picked);
    }

    fadeRow(row);
  }

  private _scrolled = (ev: Event & { currentTarget: HTMLElement }) =>
    fadeRow(ev.currentTarget);

  /** While they wait for the history, the custom order keeps their height. */
  private get _options() {
    return this._shown ?? (this._stateObj ? this._candidates : []);
  }

  private get _canOpen() {
    return Boolean(
      this._stateObj && canOpen(this.config, this._options.length)
    );
  }

  protected override render() {
    const stateObj = this._stateObj;
    const options = this._options;

    const title = this.titled ? html`<slot name="title"></slot>` : nothing;

    if (!stateObj || !options.length) {
      return html`${this.titled ? html`<div class="head">${title}</div>` : nothing}
        <div class="empty">
          ${stateObj ? this.hass.formatEntityState(stateObj) : `${this.config.entity} not found`}
        </div>`;
    }

    const picked = this._picked;
    const look = lookOf(this.config, this.tile);
    const question = this._renderQuestion();

    if (!canOpen(this.config, options.length)) {
      const always = this._renderGroup(options, this._fitted(look), picked);

      return this.titled
        ? html`<div class="head">${title}</div>
            ${always}${question}`
        : html`${always}${question}`;
    }

    const inPlace = this._open && !this._over;

    return html`${
      this.titled || inPlace
        ? html`<div class="head">
            ${this.titled ? title : html`<span class="title">${this.label}</span>`}
            ${this._renderArrow(inPlace)}
          </div>`
        : nothing
    }
    ${
      inPlace
        ? html`<div class="opened">
            ${this._renderGroup(options, look, picked)}
          </div>`
        : this._renderClosed(options, this._fitted(look), picked)
    }
    ${this._open && this._over ? this._renderOver(options, look, picked) : nothing}
    ${question}`;
  }

  private _renderQuestion() {
    if (this._asking === undefined) {
      return nothing;
    }

    const { name, confirmation } = this._askedBefore(this._asking);

    return html`<visual-cards-question
      .question=${`Change ${this.label} to ${name}?`}
      .text=${questionText(confirmation)}
      .yes=${this.hass.localize?.("ui.common.ok") || "OK"}
      .no=${this.hass.localize?.("ui.common.cancel") || "Cancel"}
      @click=${this._keepIn}
      @answered=${this._answered}
    ></visual-cards-question>`;
  }

  /** An option's own wins, also one that says not to ask. */
  private _askedBefore(option: string) {
    const config = this.config.options?.find((one) => one.option === option);

    return {
      name: this._name(config ?? { option }),
      confirmation: config?.confirmation ?? this.config.confirmation,
    };
  }

  /** In a tile, what doesn't fit in its height becomes one line. */
  private _fitted(look: Look): Look {
    if (!this.tile) {
      return look;
    }

    if (this._tooLowAt !== undefined) {
      return { ...look, layout: look.labels ? "chips" : "row", line: true };
    }

    const { layout, labels } = look;

    return {
      ...look,
      line: layout === "chips" || (!labels && layout !== "list"),
    };
  }

  /**
   * At the end of the title, in the same place open and closed. Closed, the
   * row below it says the same to a screen reader and the keyboard.
   */
  private _renderArrow(open: boolean) {
    return open
      ? html`<button
          type="button"
          class="arrow-button closer"
          aria-expanded="true"
          aria-label=${this.label}
          @click=${this._close}
          @keydown=${this._leave}
        >
          ${drawIcon(mdiChevronUp)}
        </button>`
      : html`<button
          type="button"
          class="arrow-button"
          tabindex="-1"
          aria-hidden="true"
          @click=${this._show}
        >
          ${drawIcon(mdiChevronDown)}
        </button>`;
  }

  /** Alone, or as the last box after the first few options. */
  private _renderClosed(
    options: OptionConfig[],
    look: Look,
    picked: string | undefined
  ) {
    const count = firstCount(this.config);
    const first = options.slice(0, count);
    const alone = !count;

    const elsewhere = first.some(({ option }) => option === picked);

    const known =
      options.find(({ option }) => option === picked) ??
      this.config.options?.find(({ option }) => option === picked);

    // Also "Unknown" and "Unavailable", in Home Assistant's words
    const config =
      known ?? (picked === undefined ? undefined : { option: picked });

    const name =
      (config
        ? this._name(config)
        : this.hass.formatEntityState(this._stateObj)) || "Nothing picked";

    const more = `${options.length - count} more`;
    const shown = alone || !elsewhere;
    const pictured = config && look.pictures && hasPicture(config);
    const labelled = look.labels || !pictured;

    // In a tile it looks like Home Assistant's own select, with nothing picked
    const plain = alone && this.tile;
    const arrow = this.tile ? mdiMenuDown : mdiChevronDown;

    const opener = html`<button
      type="button"
      class=${classMap({ option: true, opener: true, picked: shown && Boolean(known) && !plain, more: !alone })}
      style=${shown && config?.color ? styleMap({ "--option-color": themeColor(config.color) }) : nothing}
      aria-expanded=${this._open}
      aria-haspopup=${this._over ? "dialog" : nothing}
      aria-label=${`${this.label}: ${shown ? name : more}`}
      @click=${this._show}
      @keydown=${this._once}
    >
      ${
        shown
          ? html`${pictured ? this._renderPicture(config) : nothing}
            ${labelled ? html`<span class="label" data-text=${name}>${name}</span>` : nothing}`
          : html`${drawIcon(arrow)}<span class="label">${more}</span>`
      }
      ${(alone && !this.titled) || (!alone && shown) ? drawIcon(arrow) : nothing}
    </button>`;

    return alone
      ? html`<div
          class=${`group list closed ${look.size} ${this.tile ? "tile" : ""} ${labelled ? "" : "unnamed"} ${this._stateObj?.state === "unavailable" ? "unavailable" : ""}`}
          style=${this._groupStyle}
        >
          ${opener}
        </div>`
      : this._renderGroup(first, look, picked, opener);
  }

  private _renderOver(
    options: OptionConfig[],
    look: Look,
    picked: string | undefined
  ) {
    const close = this.hass.localize?.("ui.common.close") || "Close";

    if (this._inParts) {
      return html`<visual-cards-over
        class="opened"
        .label=${this.label}
        .closeLabel=${close}
        .opener=${this._opener}
        .lockScroll=${this.config.lock_scroll === true}
        .covered=${this._asking !== undefined}
        @leave=${(ev: CustomEvent<Event | null>) => this._turn(false, ev.detail ?? undefined)}
        @gone=${this._gone}
        @shown=${this._overShown}
      >
        <div class="room">${this._renderGroup(options, look, picked)}</div>
      </visual-cards-over>`;
    }

    return html`<dialog
      class="opened"
      aria-label=${this.label}
      @cancel=${this._close}
      @close=${this._close}
      @pointerdown=${(ev: Event) => {
        this._pressedOutside = ev.target === ev.currentTarget;
      }}
      @click=${(ev: Event) => {
        if (this._pressedOutside && ev.target === ev.currentTarget) {
          this._close(ev);
        }
      }}
    >
      <div class="bar">
        <button
          type="button"
          class="arrow-button closer"
          aria-label=${close}
          @click=${this._close}
          @keydown=${this._once}
        >
          ${drawIcon(mdiClose)}
        </button>
        <h2>${this.label}</h2>
      </div>
      <div class="body">
        <div class="room">${this._renderGroup(options, look, picked)}</div>
      </div>
    </dialog>`;
  }

  private get _groupStyle() {
    const { color } = this.config;

    return color ? styleMap({ "--option-color": themeColor(color) }) : nothing;
  }

  /** `opener` comes after the options, in the same rows, but isn't one. */
  private _renderGroup(
    options: OptionConfig[],
    look: Look,
    picked: string | undefined,
    opener?: TemplateResult
  ) {
    const disabled = !isAvailable(this._stateObj);

    // One that's gone keeps its place, but can't be picked any more
    const there = options.filter(({ option }) => !this._isGone(option));

    const reachable =
      [this._focused, picked].find((name) =>
        there.some(({ option }) => option === name)
      ) ?? (there[0] ?? options[0]).option;

    const boxes = options.map((option) =>
      this._renderOption(
        option,
        look,
        option.option === picked,
        option.option === reachable,
        !this._canPick(option.option)
      )
    );

    const tile = look.line !== undefined;
    const row = look.layout === "row" || (tile && look.layout === "chips");
    const role = opener ? nothing : "radiogroup";

    return html`<style>
        ${columnRules(
          opener
            ? options.length + 1
            : this._shown
              ? this._drawnCount
              : options.length,
          look,
          this.config.columns,
          opener ? ".group.first" : undefined,
          tile && !look.labels ? LEAST_TILE_WIDTH : undefined
        )}
      </style>
      <div
        class=${`group ${look.layout} ${look.size} ${look.labels ? "" : "unnamed"} ${look.pictures ? "" : "bare"} ${row ? "sideways" : ""} ${tile ? "tile buttons" : ""} ${look.line ? "line" : ""} ${opener ? "first" : ""} ${this._waiting === undefined ? "" : "waiting"} ${this.config.color_unselected === true ? "colored" : ""} ${this.config.expandable || tile || row || look.layout === "chips" ? "steady" : ""}`}
        style=${this._groupStyle}
        ?inert=${this._waiting !== undefined}
        tabindex=${row ? -1 : nothing}
        role=${role}
        aria-label=${opener ? nothing : this.label}
        aria-disabled=${opener ? nothing : disabled}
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
        ${
          opener
            ? html`<div
                  class="radios"
                  role="radiogroup"
                  aria-label=${this.label}
                  aria-disabled=${disabled}
                >
                  ${boxes}
                </div>
                ${opener}`
            : boxes
        }
      </div>`;
  }

  private _name(config: OptionConfig) {
    const stateObj = this._stateObj;

    return (
      config.label ??
      (stateObj
        ? this.hass.formatEntityState(stateObj, config.option)
        : config.option)
    );
  }

  private _renderOption(
    config: OptionConfig,
    look: Look,
    picked: boolean,
    reachable: boolean,
    disabled: boolean
  ) {
    const label = this._name(config);
    const pictured = look.pictures && hasPicture(config);
    const labelled = look.labels || !pictured;
    const holds = doesSomething(this.config.option_hold_action);

    return html`<button
      type="button"
      role="radio"
      class=${classMap({ option: true, picked, holds })}
      style=${config.color ? styleMap({ "--option-color": themeColor(config.color) }) : nothing}
      aria-label=${labelled ? nothing : label}
      aria-checked=${picked}
      tabindex=${reachable ? 0 : -1}
      ?disabled=${disabled}
      data-option=${config.option}
      @click=${this._press.click}
      @pointerdown=${this._press.down}
      @pointermove=${this._press.move}
      @pointerup=${this._press.up}
      @pointerleave=${this._press.leave}
      @pointercancel=${this._press.leave}
      @touchend=${holds ? this._press.touchEnd : nothing}
      @contextmenu=${holds ? this._press.menu : nothing}
    >
      ${pictured ? this._renderPicture(config) : nothing}
      ${labelled ? html`<span class="label" data-text=${label}>${label}</span>` : nothing}
    </button>`;
  }

  private _renderPicture({
    picture,
    image,
    dark_mode_image,
    icon,
  }: OptionConfig) {
    if (picture) {
      return settingPicture(picture, this.parts, this.slats, this.stackSide);
    }

    if (image) {
      const dark = this.hass.themes?.darkMode && dark_mode_image;

      return html`<img alt="" src=${dark ? dark_mode_image : image} />`;
    }

    return icon ? html`<ha-icon .icon=${icon}></ha-icon>` : nothing;
  }

  /** An image would be dragged in place of the row. */
  private _noDrag = (ev: Event) => ev.preventDefault();

  private _show = (ev: Event) => this._turn(true, ev);

  private _close = (ev: Event) => this._turn(false, ev);

  /** What was pressed has left the screen. */
  private _gone = () => {
    this._turn(false);
    this._turned = "gone";
  };

  private _opener = () => inside(this.renderRoot, ".opener")[0] ?? this;

  /** A popover would take a press on the question for one outside it. */
  private _keepIn = (ev: Event) => ev.stopPropagation();

  /** The browser's back button. */
  private _back = () => {
    this._entered = false;

    if (this._asking === undefined) {
      this._turn(false);
    } else {
      // The options stay open below it, and get an entry again
      this._stopAsking();
    }
  };

  /** Held down, Enter clicks again and again. */
  private _once = (ev: KeyboardEvent) => {
    if (ev.key === "Enter" && ev.repeat) {
      ev.preventDefault();
    }
  };

  /** Escape closes what's open in place, as the browser does over the page. */
  private _leave = (ev: KeyboardEvent) => {
    this._once(ev);

    if (ev.key === "Escape" && this._open && this._canOpen && !this._over) {
      ev.preventDefault();
      ev.stopPropagation();
      this._close(ev);
    }
  };

  private _pressed(kind: PressKind, target: HTMLElement, ev: Event) {
    const { option } = target.dataset;

    if (
      option === undefined ||
      this._previewing ||
      this._asking !== undefined
    ) {
      return;
    }

    if (kind === "tap") {
      this._tap(option, ev);
    } else {
      this._runExtra(
        kind === "hold"
          ? this.config.option_hold_action
          : this.config.option_double_tap_action,
        ev
      );
    }
  }

  private _tap(option: string, ev: Event) {
    if (this._pending.isRepeat(option)) {
      return;
    }

    if (option !== (this._pending.option ?? this._stateObj?.state)) {
      if (asksFirst(this._askedBefore(option).confirmation)) {
        this._asking = option;

        return;
      }

      this._send(option);
    } else if (this.config.selected_tap_action) {
      this._pending.pressed(option);
      this._runSelected(this.config.selected_tap_action);
    }

    if (this.config.close_on_select !== false) {
      this._close(ev);
    }
  }

  private _answered = (ev: CustomEvent<{ yes: boolean }>) => {
    const option = this._asking;
    this._stopAsking();

    // It can have been picked or gone since it asked
    if (
      !ev.detail.yes ||
      option === undefined ||
      option === this._picked ||
      !this._canPick(option)
    ) {
      return;
    }

    this._send(option);

    if (this.config.close_on_select !== false) {
      this._turn(false);
    }
  };

  /** What it opens would be below the options that are open over the page. */
  private _runExtra(action: ActionConfig | undefined, ev: Event) {
    if (!action || !doesSomething(action)) {
      return;
    }

    const run = () => runAction(this, this.config.entity, action);

    if (this._overlay) {
      this._close(ev);
      void closeEntry(this._back).then(run);
    } else {
      run();
    }
  }

  private _runSelected(action: ActionConfig) {
    const run = () => runAction(this, this.config.entity, action);

    // It can open a dialog or another view, which come next in the history
    if (this._overlay && this.config.close_on_select !== false) {
      void closeEntry(this._back).then(run);
    } else {
      run();
    }
  }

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
  private _keyDown = (
    ev: KeyboardEvent & { target: HTMLElement; currentTarget: HTMLElement }
  ) => {
    this._leave(ev);

    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      ev.key
    ];

    if (step === undefined || ev.ctrlKey || ev.metaKey || ev.altKey) {
      return;
    }

    const group = ev.currentTarget;
    const buttons = inside(group, '[role="radio"]:not(:disabled)');
    const at = buttons.indexOf(ev.target);

    ev.preventDefault();

    // The box that opens the rest is no option
    if (at === -1) {
      return;
    }

    const next = buttons[(at + step + buttons.length) % buttons.length];
    next.focus();

    if (group.classList.contains("sideways")) {
      showInRow(group, next);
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
    .waiting {
      visibility: hidden;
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
    /* In its color too. The border and the tint still say which is picked */
    .colored .option:not(.picked) .picture,
    .colored .option:not(.picked) ha-icon {
      fill: var(--color);
      color: var(--color);
    }
    .colored .option:not(.picked) .arrow {
      stroke: var(--color);
    }
    .holds {
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    .option[data-held]:not(:disabled) {
      background: color-mix(in srgb, var(--color) 28%, transparent);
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
    .sideways {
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
    .sideways.more-left {
      --fade-left: min(36px, 12%);
    }
    .sideways.more-right {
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
      padding-block: 6px;
      padding-inline: 8px 12px;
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
      padding-block: 4px;
      padding-inline: 8px 12px;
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

    /*
     * A name keeps the room for both its weights, whichever is wider: nothing
     * beside it moves when it's picked
     */
    .steady .label::after {
      content: attr(data-text);
      display: block;
      height: 0;
      overflow: hidden;
      visibility: hidden;
      font-weight: var(--ha-font-weight-medium, 500);
    }
    .steady .picked .label::after {
      font-weight: var(--ha-font-weight-normal, 400);
    }

    /* The title or the name, with the arrow at its end */
    .head,
    .bar {
      display: flex;
      align-items: center;
    }
    .head {
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .title,
    ::slotted([slot="title"]) {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .title {
      padding: 2px;
      font-size: var(--ha-font-size-m, 14px);
      font-weight: var(--ha-font-weight-medium, 500);
      line-height: 20px;
    }
    .sign {
      flex: none;
      width: 24px;
      height: 24px;
      fill: currentColor;
    }
    .arrow-button {
      display: grid;
      flex: none;
      place-items: center;
      width: 24px;
      height: 24px;
      margin: 0;
      padding: 0;
      border: none;
      border-radius: var(--ha-border-radius-md, 8px);
      background: none;
      color: var(--secondary-text-color);
      cursor: pointer;
      outline: none;
      -webkit-tap-highlight-color: transparent;
    }
    .arrow-button:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .radios {
      display: contents;
    }

    /* Closed: the picked one, and what opens the rest */
    .group.closed {
      --columns: 1;
    }
    .closed .label {
      font-weight: var(--ha-font-weight-medium, 500);
    }
    .closed .sign {
      margin-inline-start: auto;
      color: var(--secondary-text-color);
    }
    .more:not(.picked) .label,
    .more .sign {
      color: var(--secondary-text-color);
    }
    .grid .more .label + .sign,
    .row .more .label + .sign,
    .list .more .label + .sign,
    .more .picture + .sign,
    .more ha-icon + .sign,
    .more img + .sign {
      position: absolute;
      inset-block: 4px auto;
      inset-inline: auto 4px;
      width: 16px;
      height: 16px;
    }
    .list .more .sign:first-child {
      width: var(--picture-width);
    }
    @container (max-width: 149px) {
      .closed .option {
        flex-direction: row;
        gap: 6px;
        padding: 6px 8px;
      }
    }

    /* Over the page. Its own room decides how many fit beside each other */
    dialog {
      box-sizing: border-box;
      width: min(400px, 100vw - 40px);
      max-height: calc(100dvh - 48px);
      padding: 0;
      overflow: hidden;
      border: none;
      border-radius: var(--ha-dialog-border-radius, 28px);
      background: var(
        --ha-dialog-surface-background,
        var(--card-background-color, #fff)
      );
      color: var(--primary-text-color);
      box-shadow: 0 8px 32px rgb(0 0 0 / 35%);
      white-space: normal;
      pointer-events: auto;
    }
    dialog[open] {
      display: flex;
      flex-direction: column;
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 40%);
    }
    .bar {
      flex: none;
      gap: 12px;
      padding-block: 12px 4px;
      padding-inline: 8px 16px;
    }
    .bar .arrow-button {
      width: 40px;
      height: 40px;
      color: inherit;
    }
    h2 {
      min-width: 0;
      margin: 0;
      font-size: 20px;
      font-weight: var(--ha-font-weight-normal, 400);
      line-height: 28px;
      overflow-wrap: anywhere;
    }
    .body {
      min-height: 0;
      padding: 4px 16px 16px;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .room {
      container-type: inline-size;
    }

    /* For a finger, 44 px. A chip's reaches past what's drawn */
    @media (any-pointer: coarse) {
      .option,
      .row .option,
      .unnamed .option,
      .bare .option {
        min-height: 44px;
      }
      .arrow-button {
        position: relative;
        z-index: 1;
        width: 44px;
        height: 44px;
        margin-block: -10px -8px;
        margin-inline: 0 -10px;
      }
      .bar .arrow-button {
        width: 44px;
        height: 44px;
        margin: -2px;
      }
      .title {
        padding-block: 1px;
      }
      .chips {
        padding-top: 4px;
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

    /* A tile's row, which is as high as every part of it may be */
    .tile {
      --row: var(--feature-height, 42px);
    }
    .tile.unnamed {
      --picture-width: 31px;
      --picture-height: 24px;
      --icon-size: 20px;
    }
    .tile.unnamed .option {
      min-width: 44px;
      padding-inline: 4px;
    }
    .tile.unnamed .picture {
      max-width: none;
    }

    /*
     * Not closed, it's the "Buttons" style of Home Assistant's own select:
     * these are the styles of its ha-control-select
     */
    .tile.buttons {
      --radius: var(--feature-border-radius, 12px);
      gap: 0;
      border-radius: var(--radius);
      background: rgb(128 128 128 / 20%) content-box;
    }
    @supports (color: color-mix(in srgb, red 20%, transparent)) {
      .tile.buttons {
        background: color-mix(in srgb, var(--disabled-color) 20%, transparent)
          content-box;
      }
    }
    /* Rounded inside its room for the focus ring */
    .tile.buttons.sideways {
      border-radius: calc(var(--radius) + 4px);
    }
    .tile.buttons .option {
      --color: var(--option-color, var(--feature-color, var(--primary-color)));
      border: none;
      border-radius: var(--radius);
      outline: none;
      background: none;
      font-weight: var(--ha-font-weight-medium, 500);
      user-select: none;
      -webkit-user-select: none;
    }
    @media (hover: hover) {
      .tile.buttons .option:hover:not(:disabled) {
        background: color-mix(in srgb, var(--color) 20%, transparent);
      }
    }
    .tile.buttons .option[data-held]:not(:disabled) {
      background: color-mix(in srgb, var(--color) 35%, transparent);
    }
    .tile.buttons .option.picked,
    .tile.buttons .option.picked:hover:not(:disabled) {
      box-shadow: none;
      background: var(--color);
      color: white;
    }
    /* A light color of its own gets dark text, if the browser can tell */
    @supports (color: oklch(from red l c h)) {
      .tile.buttons .option.picked {
        --on-color: oklch(
          from var(--option-color) clamp(0.2, (0.75 - l) * 1000, 1) 0 0
        );
        color: var(--on-color, white);
      }
    }
    .tile.buttons .option.picked[data-held]:not(:disabled) {
      background: color-mix(in srgb, var(--color) 80%, transparent);
    }
    .tile.buttons .option:focus-visible {
      box-shadow: 0 0 0 2px var(--color);
    }
    .tile.buttons .option:disabled {
      --color: var(--disabled-color);
      opacity: 1;
      color: var(--disabled-color);
    }
    .tile.buttons .option.picked:disabled {
      color: white;
    }
    .tile.buttons :is(.picture, ha-icon) {
      fill: currentColor;
      color: inherit;
    }
    .tile.buttons .arrow {
      stroke: currentColor;
    }
    .tile.buttons .sign {
      width: 20px;
      height: 20px;
    }
    .tile.buttons :is(.label, .sign) {
      color: inherit;
      font-weight: inherit;
    }

    .tile.buttons.row .option {
      flex: 1 0 auto;
      max-width: none;
    }

    /* All as wide as each other, until there's no room for the names */
    .tile.line {
      flex-wrap: nowrap;
    }
    .tile.line .option {
      box-sizing: border-box;
      flex: 1 0 0;
      flex-direction: row;
      width: auto;
      min-width: max-content;
      max-width: none;
      height: var(--row);
      min-height: 0;
      padding: 0 6px;
    }
    /* 44 px with an icon, for a finger */
    .tile.line.unnamed .option {
      padding-inline: 12px;
    }
    /* Its columns are at least as wide */
    .tile.line.grid .option {
      min-width: 0;
      padding-inline: 4px;
    }
    .tile.line .label {
      min-width: 24px;
      max-width: min(160px, 100cqi - 60px);
      overflow: hidden;
      font-size: inherit;
      line-height: var(--ha-line-height-condensed, 1.2);
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .tile.line .label:only-child {
      min-width: 32px;
    }
    .tile.line :is(.picture, ha-icon, img):not(:last-child) {
      margin-inline-start: 4px;
    }
    .tile.line .label:not(:first-child) {
      margin-inline-end: 4px;
    }
    .tile.chips .option::before {
      content: none;
    }

    /*
     * Closed in a tile, it's Home Assistant's own select: these are the styles
     * of its ha-control-select-menu, as its tile features set them
     */
    .tile.closed {
      --picture-width: 25px;
      --picture-height: 20px;
      --icon-size: 20px;
    }
    .tile.closed .option {
      z-index: 0;
      box-sizing: border-box;
      flex-direction: row;
      justify-content: flex-start;
      gap: 10px;
      width: 100%;
      height: var(--row);
      min-height: 0;
      padding: 6px 10px;
      overflow: hidden;
      border: none;
      border-radius: var(--feature-border-radius, 12px);
      outline: none;
      background: none;
      font-family: var(--ha-font-family-body, inherit);
      font-weight: var(--ha-font-weight-normal, 400);
      line-height: normal;
      letter-spacing: 0.25px;
      user-select: none;
      -webkit-user-select: none;
      transition:
        box-shadow 180ms ease-in-out,
        color 180ms ease-in-out;
    }
    .tile.closed .option:focus-visible {
      box-shadow: 0 0 0 2px var(--feature-color, var(--primary-color));
    }
    /* Painted over the name, as theirs is, and below the icon and the arrow */
    .tile.closed .option::before {
      content: "";
      position: absolute;
      inset: 0;
      background-color: var(--disabled-color);
      opacity: 0.2;
      transition: background-color 180ms ease-in-out;
    }
    .tile.closed .option:hover::before {
      background-color: var(--ha-color-on-neutral-quiet, var(--disabled-color));
    }
    .tile.closed.unavailable .option {
      color: var(--disabled-color);
    }
    .tile.closed .label {
      flex: 1;
      overflow: hidden;
      font-weight: inherit;
      line-height: inherit;
      text-align: start;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    /* Theirs keeps the gap of an icon that isn't there */
    .tile.closed .label:first-child {
      margin-inline-start: 10px;
    }
    .tile.closed :is(.picture, ha-icon, img, .sign) {
      position: relative;
      flex: none;
    }
    .tile.closed :is(.picture, ha-icon) {
      max-width: none;
      fill: var(--option-color, currentColor);
      color: var(--option-color, currentColor);
    }
    .tile.closed ha-icon {
      width: auto;
    }
    .tile.closed .arrow {
      stroke: var(--option-color, currentColor);
    }
    .tile.closed .sign {
      width: 20px;
      height: 20px;
      color: inherit;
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
      .picked ha-icon,
      .picked .sign {
        fill: HighlightText;
        color: HighlightText;
      }
      .tile.closed .option,
      .tile.buttons .option {
        border: 1px solid ButtonBorder;
      }
      .tile.buttons .option.picked,
      .tile.buttons .option.picked:hover:not(:disabled) {
        background: Highlight;
        color: HighlightText;
      }
      .tile.closed .option::before {
        content: none;
      }
      .tile.closed .option:focus-visible,
      .tile.buttons .option:focus-visible {
        outline: 2px solid Highlight;
      }
      dialog {
        border: 1px solid CanvasText;
      }
      .picked .arrow {
        stroke: HighlightText;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .option,
      .tile.closed .option,
      .tile.closed .option::before {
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
