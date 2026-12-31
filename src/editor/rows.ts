/**
 * The list both editors use for covers and options: rows that open, and that
 * are put in order by dragging, with the arrow keys or with buttons.
 *
 * @module
 */
import { mdiDragHorizontalVariant } from "@mdi/js";
import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, queryAll, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { words } from "./words";

export interface Row {
  /** Stays the same while the row is moved or edited. */
  key: string;
  name: string;
  secondary?: string;
  /** In place of `secondary` while the row is closed: open, a field says it. */
  summary?: string;
  /** Only while the row is closed too. */
  picture?: unknown;
  /** Beside the row, where it's reached without opening it. */
  button: { label: string; path: string; press: () => void };
  content: () => TemplateResult;
}

@customElement("visual-cards-rows")
export class VisualCardsRows extends LitElement {
  @property({ attribute: false }) public rows: Row[] = [];

  /** Whether their order means anything. */
  @property({ type: Boolean }) public fixed = false;

  @queryAll("ha-expansion-panel") private _panels!: NodeListOf<HTMLElement>;

  @queryAll(".handle") private _handles!: NodeListOf<HTMLElement>;

  /**
   * The keys of the open rows. Only they have their content in the page: a
   * finger drags a copy of a row, and Home Assistant's forms fail in a copy.
   */
  @state() private _open: ReadonlySet<string> = new Set();

  /** Told to a screen reader, which doesn't see a row move. */
  @state() private _said = "";

  /** Opens one row, closes the others and puts the focus on it. */
  public async open(key: string) {
    await this.updateComplete;
    const at = this.rows.findIndex((row) => row.key === key);
    const panels = [...this._panels];
    this._open = new Set([key]);
    panels.forEach((panel, index) => {
      panel.toggleAttribute("expanded", index === at);
    });

    // Without an order to change, a row has no handle
    (this._handles.item(at) ?? panels[at]?.parentElement)?.focus();
  }

  private _toggled(key: string, open: boolean) {
    const keys = new Set(this._open);

    if (open) {
      keys.add(key);
    } else {
      keys.delete(key);
    }

    this._open = keys;
  }

  protected override render() {
    return html`<ha-sortable
        handle-selector=".handle"
        draggable-selector=".row"
        @item-moved=${this._dragged}
      >
        <div class="rows" role="list">
          ${repeat(
            this.rows,
            ({ key }) => key,
            (row, index) => this._renderRow(row, index)
          )}
        </div>
      </ha-sortable>
      <div class="said" role="status">${this._said}</div>`;
  }

  private _renderRow(row: Row, index: number) {
    const { button, key, name } = row;
    const open = this._open.has(key);

    return html`<div class="row" role="listitem" tabindex="-1" data-key=${key}>
      ${
        this.rows.length > 1 && !this.fixed
          ? html`<div
              class="handle"
              role="button"
              tabindex="0"
              aria-label=${words.move(name)}
              title=${words.moveHint}
              @keydown=${(ev: KeyboardEvent) => this._keyDown(ev, index)}
              @pointermove=${(ev: PointerEvent) => this._pulled(ev, key)}
            >
              <ha-svg-icon .path=${mdiDragHorizontalVariant}></ha-svg-icon>
            </div>`
          : nothing
      }
      <ha-expansion-panel
        outlined
        .header=${name}
        .secondary=${row.secondary ?? (open ? undefined : row.summary)}
        @expanded-will-change=${(ev: CustomEvent<{ expanded: boolean }>) => {
          // Not a panel inside the row
          if (ev.target === ev.currentTarget) {
            this._toggled(key, ev.detail.expanded);
          }
        }}
      >
        ${
          row.picture && !open
            ? html`<div class="small" slot="leading-icon">${row.picture}</div>`
            : nothing
        }
        ${open ? this._renderContent(row, index) : nothing}
      </ha-expansion-panel>
      <ha-icon-button
        .label=${button.label}
        .path=${button.path}
        @click=${button.press}
      ></ha-icon-button>
    </div>`;
  }

  private _renderContent(row: Row, index: number) {
    const { length } = this.rows;

    return html`<div class="content">
      ${row.content()}
      ${
        length > 1 && !this.fixed
          ? html`<div class="buttons">
              <ha-button
                appearance="plain"
                .disabled=${index === 0}
                @click=${() => this._move(index, index - 1)}
                >${words.moveUp}</ha-button
              >
              <ha-button
                appearance="plain"
                .disabled=${index === length - 1}
                @click=${() => this._move(index, index + 1)}
                >${words.moveDown}</ha-button
              >
            </div>`
          : nothing
      }
    </div>`;
  }

  /** A drag begins: closed before the sortable copies the row. */
  private _pulled(ev: PointerEvent, key: string) {
    if (ev.buttons && this._open.has(key)) {
      this._toggled(key, false);
      this.renderRoot
        .querySelector(`.row[data-key="${CSS.escape(key)}"] > [expanded]`)
        ?.removeAttribute("expanded");
    }
  }

  private _dragged = (
    ev: CustomEvent<{ oldIndex: number; newIndex: number }>
  ) => {
    ev.stopPropagation();
    this._move(ev.detail.oldIndex, ev.detail.newIndex);
  };

  private _keyDown(ev: KeyboardEvent, index: number) {
    const step = { ArrowUp: -1, ArrowDown: 1 }[ev.key];

    if (step === undefined || ev.ctrlKey || ev.metaKey || ev.altKey) {
      return;
    }

    ev.preventDefault();
    this._move(index, index + step);
  }

  private _move(from: number, to: number) {
    const { length } = this.rows;

    if (from === to || to < 0 || to >= length) {
      return;
    }

    const { name } = this.rows[from];
    const focused = this.shadowRoot?.activeElement;

    this.dispatchEvent(new CustomEvent("row-moved", { detail: { from, to } }));
    this._said = words.moved(name, to + 1, length);

    // Moving a row in the page takes the focus off it
    if (focused instanceof HTMLElement) {
      this.updateComplete
        .then(() => {
          const still = focused.isConnected && !focused.matches("[disabled]");
          (still ? focused : this._handles[to]).focus();
        })
        .catch(() => undefined);
    }
  }

  static override styles = css`
    :host {
      display: block;
      /* Holds .said, which would otherwise make the dialog longer */
      position: relative;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .row {
      display: flex;
      align-items: flex-start;
      outline: none;
    }
    .handle {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 48px;
      margin-inline-start: -8px;
      border-radius: var(--ha-border-radius-md, 8px);
      color: var(--secondary-text-color);
      cursor: grab;
      touch-action: none;
    }
    .handle > * {
      pointer-events: none;
    }
    .handle:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    ha-expansion-panel {
      flex: 1;
      min-width: 0;
      --expansion-panel-summary-padding: 0 8px;
      --expansion-panel-content-padding: 0 12px 4px;
    }
    ha-icon-button {
      flex: none;
      margin-inline-end: -8px;
      color: var(--secondary-text-color);
    }
    .small {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 32px;
      margin-inline-end: 12px;
      color: var(--secondary-text-color);
    }
    .small img {
      max-width: 100%;
      max-height: 100%;
    }
    .content,
    .images {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding-top: 8px;
    }
    .content {
      container-type: inline-size;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
    }
    .hint {
      margin: 0;
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-s, 12px);
    }
    .drawing {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .drawing > .large {
      flex: none;
      width: clamp(64px, 28cqw, 96px);
    }
    .drawing.none > .large {
      opacity: 0.4;
    }
    .sliders {
      flex: 1;
      min-width: 0;
    }
    .slider {
      display: block;
    }
    .slider > span {
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .slider output {
      color: var(--secondary-text-color);
      font-variant-numeric: tabular-nums;
    }
    input[type="range"] {
      display: block;
      width: 100%;
      height: 44px;
      margin: 0;
      appearance: none;
      background: none;
      cursor: pointer;
      touch-action: pan-y;
    }
    input::-webkit-slider-runnable-track {
      height: 4px;
      border-radius: 2px;
      background: var(--disabled-color);
    }
    input::-moz-range-track {
      height: 4px;
      border-radius: 2px;
      background: var(--disabled-color);
    }
    input::-webkit-slider-thumb {
      width: 20px;
      height: 20px;
      margin-top: -8px;
      appearance: none;
      border-radius: 50%;
      background: var(--primary-color);
    }
    input::-moz-range-thumb {
      width: 20px;
      height: 20px;
      border: none;
      border-radius: 50%;
      background: var(--primary-color);
    }
    input:focus-visible {
      outline: none;
    }
    input:focus-visible::-webkit-slider-thumb {
      outline: 2px solid var(--primary-color);
      outline-offset: 3px;
    }
    input:focus-visible::-moz-range-thumb {
      outline: 2px solid var(--primary-color);
      outline-offset: 3px;
    }
    /* Here the browser takes away the backgrounds, which are all there is */
    @media (forced-colors: active) {
      input::-webkit-slider-runnable-track {
        background: CanvasText;
        forced-color-adjust: none;
      }
      input::-moz-range-track {
        background: CanvasText;
        forced-color-adjust: none;
      }
      input::-webkit-slider-thumb {
        background: Highlight;
        forced-color-adjust: none;
      }
      input::-moz-range-thumb {
        box-sizing: border-box;
        /* Highlight can be see-through in Firefox */
        border: 2px solid CanvasText;
        background: Highlight;
        forced-color-adjust: none;
      }
    }
    .picture {
      display: block;
      width: 100%;
      height: auto;
      fill: var(--secondary-text-color);
    }
    .large .picture {
      fill: var(--primary-color);
    }
    .arrow {
      fill: none;
      stroke: var(--secondary-text-color);
      stroke-width: 3.5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .large .arrow {
      stroke: var(--primary-color);
    }
    .said {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-rows": VisualCardsRows;
  }
}
