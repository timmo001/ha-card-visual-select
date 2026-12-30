/**
 * A slider for a real motor. It reports every move, and sends once, when a
 * drag is let go. A tap or a click sends nothing. A mouse can drag from
 * anywhere on it. A finger or a pen has to start on the knob, whatever in its
 * slot has `data-knob`: the rest scrolls the page. The arrow keys only change
 * what's shown: Enter, Space or leaving the slider sends it, Escape doesn't.
 *
 * What it looks like is up to its slot.
 *
 * @module
 */
import { css, html, LitElement, type PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import { clampPercent } from "../drawing/geometry";

const DRAG_FROM = 6;

/** A finger that lands this soon after a scroll is stopping it. */
const SCROLL_REST = 250;

/** When each part of the page last scrolled. */
const scrolls = new WeakMap<EventTarget, number>();

window.addEventListener(
  "scroll",
  (ev) => {
    if (ev.target) {
      scrolls.set(ev.target, performance.now());
    }
  },
  { capture: true, passive: true }
);

/** Only what the slider is in counts: another card can scroll by itself. */
const justScrolled = (slider: Node) => {
  let node: Node | null = slider;

  while (node) {
    if (performance.now() - (scrolls.get(node) ?? -Infinity) < SCROLL_REST) {
      return true;
    }

    node = node instanceof ShadowRoot ? node.host : node.parentNode;
  }

  return false;
};

/** As a click beside anything that takes the focus does. */
const blurFocused = () => {
  let focused = document.activeElement;

  while (focused?.shadowRoot?.activeElement) {
    focused = focused.shadowRoot.activeElement;
  }

  if (focused instanceof HTMLElement) {
    focused.blur();
  }
};

interface Drag {
  pointerId: number;
  x: number;
  y: number;
  value: number;
  /** From where the value is, not to where the pointer is. */
  relative: boolean;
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

  /** Where the arrow keys are: shown, not sent. */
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
    // Only Tab gives it the keyboard. After a click, Page Down is for the page
    this.addEventListener("mousedown", (ev) => {
      ev.preventDefault();
      blurFocused();
    });
    this.addEventListener("keydown", this._keyDown);
    // Removing it from the page blurs it first, which isn't leaving it
    this.addEventListener("blur", () => queueMicrotask(this._left));
    this.addEventListener("contextmenu", (ev) => {
      if (this._drag) {
        ev.preventDefault();
      }
    });
  }

  public override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("role", "slider");
    this.setAttribute("aria-valuemin", "0");
    this.setAttribute("aria-valuemax", "100");
    window.addEventListener("blur", this._away);
    document.addEventListener("visibilitychange", this._away);
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("blur", this._away);
    document.removeEventListener("visibilitychange", this._away);
    this._cancel();
    this._dropKeys();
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
      this._dropKeys();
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

    if (drag.relative) {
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

    // A pen scrolls the page too
    const touch = ev.pointerType !== "mouse";

    if (touch && justScrolled(this)) {
      return;
    }

    const onKnob =
      ev.target instanceof Element && ev.target.closest("[data-knob]") !== null;

    if (touch && !onKnob) {
      return;
    }

    this._drag = {
      pointerId: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      value: this.value ?? 50,
      relative: this.relative || onKnob,
      moved: false,
    };
    window.addEventListener("keydown", this._escape, { capture: true });

    // A finger may still turn out to be scrolling
    if (!touch) {
      this.setPointerCapture(ev.pointerId);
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

    if (!drag.moved) {
      const x = Math.abs(ev.clientX - drag.x);
      const y = Math.abs(ev.clientY - drag.y);
      const [along, across] = this.axis === "y" ? [y, x] : [x, y];

      if (ev.pointerType !== "mouse" && across >= DRAG_FROM && across > along) {
        this._cancel();

        return;
      }

      if (along < DRAG_FROM) {
        return;
      }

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

    if (ev.key === "Escape") {
      this._dropKeys();

      return;
    }

    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      this._sendKeys();

      return;
    }

    const wanted = next.get(ev.key);

    if (wanted === undefined) {
      return;
    }

    ev.preventDefault();
    this._keyValue = clampPercent(wanted);
    this._fire("slider-moved", this._keyValue);
  };

  private _dropKeys() {
    if (this._keyValue !== undefined) {
      this._keyValue = undefined;
      this._fire("slider-moved");
    }
  }

  /** Another window or tab, or a locked phone: nobody chose to send. */
  private _away = () => {
    if (!document.hasFocus() || document.visibilityState === "hidden") {
      this._cancel();
      this._dropKeys();
    }
  };

  /** The focus went elsewhere on the page, or the page lost it. */
  private _left = () => {
    this._away();
    this._sendKeys();
  };

  private _sendKeys = () => {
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
      touch-action: manipulation;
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
