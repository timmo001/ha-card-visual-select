/**
 * A slider for a real motor. It reports every move, and sends once, when a
 * drag is let go. A tap or a click sends nothing. The page can always be scrolled from on top of it without moving
 * anything:
 *
 * - Sideways, the browser tells a drag from a scroll (`touch-action`).
 * - Upright they're the same movement, so a finger has to rest on it first.
 *
 * What it looks like is up to its slot.
 *
 * @module
 */
import { css, html, LitElement, type PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import { clampPercent } from "../drawing/geometry";

const HOLD = 250;
const DRAG_FROM = 6;

/** A finger that lands this soon after a scroll is stopping it. */
const SCROLL_REST = 250;
const KEYS_REST = 600;

let lastScroll = -Infinity;

window.addEventListener(
  "scroll",
  () => {
    lastScroll = performance.now();
  },
  { capture: true, passive: true }
);

interface Drag {
  pointerId: number;
  x: number;
  y: number;
  value: number;
  ready: boolean;
  moved: boolean;
}

@customElement("visual-cards-slider")
export class VisualCardsSlider extends LitElement {
  @property({ type: Number }) public value?: number;

  @property({ reflect: true }) public axis: "x" | "y" = "x";

  /** 100 at the left or the bottom, not the right or the top. */
  @property({ type: Boolean }) public reverse = false;

  /** Drags from where the value is, as on a drawing. */
  @property({ type: Boolean }) public relative = false;

  /** The share of its size that the whole range takes. */
  @property({ type: Number }) public range = 1;

  @property({ type: Boolean, reflect: true }) public disabled = false;

  @property() public label = "";

  private _drag?: Drag;

  private _holdTimer?: ReturnType<typeof setTimeout>;

  private _keyTimer?: ReturnType<typeof setTimeout>;

  private _keyValue?: number;

  constructor() {
    super();
    this.addEventListener("pointerdown", this._pointerDown);
    this.addEventListener("pointermove", this._pointerMove);
    this.addEventListener("pointerup", this._pointerUp);
    this.addEventListener("pointercancel", this._cancel);
    this.addEventListener("lostpointercapture", (ev) => {
      // Taking the capture over from what's inside it says so here too
      if (ev.target === this && ev.pointerId === this._drag?.pointerId) {
        this._cancel();
      }
    });
    this.addEventListener("keydown", this._keyDown);
    this.addEventListener("blur", this._sendKeys);
    this.addEventListener("contextmenu", (ev) => {
      if (this._drag) {
        ev.preventDefault();
      }
    });
    // Keeps the page still, once a finger has rested on an upright slider
    this.addEventListener(
      "touchmove",
      (ev) => {
        if (this._drag?.ready && ev.cancelable) {
          ev.preventDefault();
        }
      },
      { passive: false }
    );
  }

  public override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("role", "slider");
    this.setAttribute("aria-valuemin", "0");
    this.setAttribute("aria-valuemax", "100");
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._cancel();
    clearTimeout(this._keyTimer);
    this._keyValue = undefined;
  }

  protected override updated(changed: PropertyValues<this>): void {
    this.tabIndex = this.disabled ? -1 : 0;
    this.setAttribute("aria-label", this.label);
    this.setAttribute("aria-disabled", String(this.disabled));
    this.setAttribute(
      "aria-orientation",
      this.axis === "y" ? "vertical" : "horizontal"
    );

    if (this.value === undefined) {
      this.removeAttribute("aria-valuenow");
    } else {
      this.setAttribute("aria-valuenow", String(Math.round(this.value)));
      this.setAttribute("aria-valuetext", `${Math.round(this.value)}%`);
    }

    if (changed.has("disabled") && this.disabled) {
      this._cancel();
    }
  }

  private _fire(type: "slider-moved" | "value-changed", value?: number) {
    this.dispatchEvent(new CustomEvent(type, { detail: { value } }));
  }

  private _valueAt(drag: Drag, ev: PointerEvent): number {
    const box = this.getBoundingClientRect();
    const upright = this.axis === "y";
    const size = (upright ? box.height : box.width) * this.range;
    const direction = this.reverse ? -1 : 1;

    if (this.relative) {
      const moved = upright ? drag.y - ev.clientY : ev.clientX - drag.x;

      return Math.round(
        clampPercent(drag.value + (moved / size) * 100 * direction)
      );
    }

    const share = upright
      ? (box.bottom - ev.clientY) / size
      : (ev.clientX - box.left) / size;

    return Math.round(clampPercent((this.reverse ? 1 - share : share) * 100));
  }

  private _pointerDown = (ev: PointerEvent) => {
    if (this.disabled || !ev.isPrimary || ev.button !== 0) {
      return;
    }

    // Its end was missed
    this._cancel();

    const touch = ev.pointerType === "touch";

    if (touch && performance.now() - lastScroll < SCROLL_REST) {
      return;
    }

    const drag: Drag = {
      pointerId: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      value: this.value ?? 50,
      ready: !touch,
      moved: false,
    };

    this._drag = drag;
    window.addEventListener("keydown", this._escape, { capture: true });

    // A finger may still turn out to be scrolling
    if (!touch) {
      this.setPointerCapture(ev.pointerId);
    }

    if (touch && this.axis === "y") {
      this._holdTimer = setTimeout(() => {
        drag.ready = true;
        this.toggleAttribute("held", true);
        navigator.vibrate?.(10);
      }, HOLD);
    }
  };

  private _pointerMove = (ev: PointerEvent) => {
    const drag = this._drag;

    if (!drag || ev.pointerId !== drag.pointerId) {
      return;
    }

    // Let go where this couldn't see it
    if ((ev.buttons & 1) === 0) {
      this._cancel();

      return;
    }

    const across = Math.abs(ev.clientX - drag.x);
    const along = Math.abs(ev.clientY - drag.y);

    if (!drag.moved) {
      if (Math.max(across, along) < DRAG_FROM) {
        return;
      }

      if (this.axis === "y" && !drag.ready) {
        this._cancel();

        return;
      }

      if (this.axis === "x" && ev.pointerType === "touch" && along > across) {
        this._cancel();

        return;
      }

      drag.ready = true;
      drag.moved = true;
      this.setPointerCapture(ev.pointerId);
      this.toggleAttribute("held", true);
    }

    this._fire("slider-moved", this._valueAt(drag, ev));
  };

  private _pointerUp = (ev: PointerEvent) => {
    const drag = this._drag;

    if (!drag || ev.pointerId !== drag.pointerId) {
      return;
    }

    const value = this._valueAt(drag, ev);
    this._end();

    if (drag.moved) {
      this._fire("value-changed", value);
    } else {
      this.dispatchEvent(new CustomEvent("slider-missed"));
    }
  };

  private _cancel = () => {
    if (this._drag?.moved) {
      this._fire("slider-moved");
    }

    this._end();
  };

  private _escape = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      this._cancel();
    }
  };

  private _end() {
    clearTimeout(this._holdTimer);
    window.removeEventListener("keydown", this._escape, { capture: true });
    const pointerId = this._drag?.pointerId;
    this._drag = undefined;

    if (pointerId !== undefined && this.hasPointerCapture(pointerId)) {
      this.releasePointerCapture(pointerId);
    }

    this.toggleAttribute("held", false);
  }

  private _keyDown = (ev: KeyboardEvent) => {
    if (this.disabled || ev.ctrlKey || ev.metaKey || ev.altKey) {
      return;
    }

    const value = this._keyValue ?? this.value ?? 50;
    const sideways = this.reverse && this.axis === "x" ? -1 : 1;

    const next = new Map([
      ["ArrowUp", value + 1],
      ["ArrowDown", value - 1],
      ["ArrowRight", value + sideways],
      ["ArrowLeft", value - sideways],
      ["PageUp", value + 10],
      ["PageDown", value - 10],
      ["Home", 0],
      ["End", 100],
    ]);

    if (ev.key === "Escape" && this._keyValue !== undefined) {
      clearTimeout(this._keyTimer);
      this._keyValue = undefined;
      this._fire("slider-moved");

      return;
    }

    const wanted = next.get(ev.key);

    if (wanted === undefined) {
      return;
    }

    ev.preventDefault();
    this._keyValue = clampPercent(wanted);
    this._fire("slider-moved", this._keyValue);
    clearTimeout(this._keyTimer);
    this._keyTimer = setTimeout(this._sendKeys, KEYS_REST);
  };

  private _sendKeys = () => {
    clearTimeout(this._keyTimer);
    const value = this._keyValue;
    this._keyValue = undefined;

    if (value !== undefined) {
      this._fire("value-changed", value);
    }
  };

  protected override render() {
    return html`<slot></slot>`;
  }

  static override styles = css`
    :host {
      display: block;
      position: relative;
      cursor: grab;
      outline: none;
      touch-action: pan-y;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    :host([held]) {
      cursor: grabbing;
    }
    :host([disabled]) {
      cursor: not-allowed;
    }
    :host(:focus-visible) {
      box-shadow:
        0 0 0 2px var(--card-background-color),
        0 0 0 4px var(--primary-color);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-slider": VisualCardsSlider;
  }
}
