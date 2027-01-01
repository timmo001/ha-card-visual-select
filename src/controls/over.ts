/**
 * What opens over the page, in Home Assistant's own parts: a popover beside
 * what was pressed, and a bottom sheet on a small screen. It follows the tile
 * popup card, which follows `ha-adaptive-popover`. What's in it comes through
 * the slot.
 *
 * @module
 */
import { mdiClose } from "@mdi/js";
import { css, html, LitElement, type PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { around } from "../ha/types";
import { onEntry } from "./back";

/** The same as Home Assistant's `ha-adaptive-dialog`. */
const SMALL = "(max-width: 870px), (max-height: 500px)";

/** The part of it that lays the page out again, which moves what was pressed. */
const NARROW = "(max-width: 870px)";

const isSmall = () => matchMedia(SMALL).matches;

/**
 * Older versions of Home Assistant don't have them all. Without `trapFocus` a
 * press outside would also reach the card below.
 */
export const hasParts = () => {
  const part = customElements.get(
    isSmall() ? "ha-adaptive-dialog" : "wa-popover"
  )?.prototype;

  return Boolean(
    part &&
    (isSmall()
      ? "headerTitle" in part
      : "trapFocus" in part && "autoSize" in part)
  );
};

/** Whether what a popover opened beside has left the screen. */
const hasLeft = (popover: Element) => {
  if (!("anchor" in popover && popover.anchor instanceof Element)) {
    return false;
  }

  const { top, bottom } = popover.anchor.getBoundingClientRect();

  return bottom < 0 || top > window.innerHeight;
};

/** The open ones that keep the page from scrolling. */
const locks = new Set<VisualCardsOver>();

let unlock: (() => void) | undefined;

/** The same as Home Assistant's `ScrollLockMixin`. */
const lockPage = () => {
  const { body, documentElement: root } = document;
  const { overflow } = body.style;
  const gutter = root.style.getPropertyValue("scrollbar-gutter");

  if (window.innerWidth > root.clientWidth) {
    root.style.setProperty("scrollbar-gutter", "stable");
  }

  body.style.overflow = "hidden";

  return () => {
    body.style.overflow = overflow;
    root.style.setProperty("scrollbar-gutter", gutter);
  };
};

/**
 * Open for as long as it's in the page. `leave` asks to close it, with the
 * event it comes from: a press, or Escape. It goes at once, without the parts'
 * own animation: until that ends no press reaches the page, also not on a
 * Stop button. `shown` comes once it's there, and `gone` asks to close it as
 * what was pressed has left the screen.
 */
@customElement("visual-cards-over")
export class VisualCardsOver extends LitElement {
  @property() public label = "";

  @property() public closeLabel = "Close";

  /** What was pressed, which it opens beside. */
  @property({ attribute: false }) public opener = (): Element => this;

  /** Keeps the page still while the popover is open. The sheet always does. */
  @property({ attribute: false }) public lockScroll = false;

  /** Something of the select's own is open on top of it. */
  @property({ type: Boolean }) public covered = false;

  @query("wa-popover, ha-adaptive-dialog") private _part!: HTMLElement | null;

  @state() private _popoverOpen = false;

  /** Decided once: another part would start over with what's in it. */
  private _small = isSmall();

  private _narrow = matchMedia(NARROW);

  /** Not the element itself: the popover would change its ARIA. */
  private _anchor = {
    getBoundingClientRect: () => this.opener().getBoundingClientRect(),
  };

  private _inSight = new IntersectionObserver((entries) => {
    const last = entries[entries.length - 1];

    if (last.isIntersecting) {
      return;
    }

    if (last.target === this.opener()) {
      this._tell("gone");
    } else {
      // It was only drawn again
      this._watch();
    }
  });

  private _visible = false;

  private _pressedOutside = false;

  private _escaped = false;

  private _frame?: number;

  public override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("wa-hide", this._keepAround, true);

    if (!this._small) {
      this._narrow.addEventListener("change", this._narrowed);
    }
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("wa-hide", this._keepAround, true);
    this._narrow.removeEventListener("change", this._narrowed);
    this._inSight.disconnect();

    if (this._frame !== undefined) {
      cancelAnimationFrame(this._frame);
    }

    locks.delete(this);

    if (!locks.size) {
      unlock?.();
      unlock = undefined;
    }
  }

  protected override firstUpdated(): void {
    if (!this._small) {
      this._frame = requestAnimationFrame(() => {
        this._popoverOpen = true;
      });
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (changed.has("covered") || changed.has("lockScroll")) {
      this._watch();
    }
  }

  protected override render() {
    if (this._small) {
      return html`<ha-adaptive-dialog
        .open=${true}
        .headerTitle=${this.label}
        @pointerdown=${{ handleEvent: this._pressed, capture: true }}
        @click=${{ handleEvent: this._clicked, capture: true }}
        @keydown=${{ handleEvent: this._keyDown, capture: true }}
        @opened=${this._show}
        @wa-hide=${this._hide}
      >
        <slot></slot>
      </ha-adaptive-dialog>`;
    }

    return html`<wa-popover
      .open=${this._popoverOpen}
      .anchor=${this._anchor}
      auto-size="vertical"
      auto-size-padding="16"
      placement="bottom"
      without-arrow
      trap-focus
      @pointerdown=${{ handleEvent: this._pressed, capture: true }}
      @click=${{ handleEvent: this._clicked, capture: true }}
      @keydown=${{ handleEvent: this._keyDown, capture: true }}
      @wa-show=${this._show}
      @wa-after-show=${this._settled}
      @wa-hide=${this._hide}
    >
      <div class="surface">
        <ha-dialog-header>
          <ha-icon-button
            slot="navigationIcon"
            data-dialog="close"
            .label=${this.closeLabel}
            .path=${mdiClose}
          ></ha-icon-button>
          <span slot="title">${this.label}</span>
        </ha-dialog-header>
        <div class="body"><slot></slot></div>
      </div>
    </wa-popover>`;
  }

  private _tell(name: "shown" | "leave" | "gone", detail?: Event) {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }

  /** Not under a question: that's answered first. */
  private _watch() {
    this._inSight.disconnect();

    if (this._visible && !this._small && !this.lockScroll && !this.covered) {
      this._inSight.observe(this.opener());
    }
  }

  /** From the part itself, not from one around or inside it. */
  private _isOwn(ev: Event) {
    if (ev.eventPhase !== Event.AT_TARGET) {
      return false;
    }

    // A dialog around this would take it for its own
    ev.stopPropagation();

    return true;
  }

  private _show = (ev: Event) => {
    if (!this._isOwn(ev) || this._visible) {
      return;
    }

    this._visible = true;

    if (!this._small) {
      // A screen reader announces the popover's own dialog, which takes no
      // name from outside its shadow root
      this._part?.shadowRoot
        ?.querySelector("dialog")
        ?.setAttribute("aria-label", this.label);

      if (this.lockScroll) {
        locks.add(this);
        unlock ??= lockPage();
      }

      this._watch();
    }

    // The part moves the focus itself in the next frame, so this asks for one
    // after it has asked for its own
    queueMicrotask(() => {
      this._frame = requestAnimationFrame(() => this._tell("shown"));
    });
  };

  /** What has the focus in here, or this itself when that's its own button. */
  private get _focused() {
    const root = this.getRootNode();
    const focused = root instanceof ShadowRoot ? root.activeElement : null;

    return this.contains(focused) ? focused : null;
  }

  /** Only now is it as high as it stays, which can leave the option below. */
  private _settled = (ev: Event) => {
    if (this._isOwn(ev)) {
      this._focused?.scrollIntoView({ block: "nearest" });
    }
  };

  /**
   * Also for a press or Escape on what's on top of it, such as the question or
   * a dialog of Home Assistant, which has the history's entry or the focus.
   */
  private _hide = (ev: Event) => {
    // Web Awesome closes one that's gone once more when the next one opens
    if (!this._isOwn(ev) || !this.isConnected) {
      return;
    }

    const focusElsewhere =
      document.activeElement !== document.body && !this._focused;

    if (!this._small && (this.covered || !onEntry() || focusElsewhere)) {
      ev.preventDefault();

      return;
    }

    this._tell("leave", this._escaped ? ev : undefined);
  };

  private _narrowed = () => this._tell("leave");

  /**
   * A popover closes every other one as it opens, also one this is in. Once
   * it's narrow this is never a popover, and one around it closes by itself.
   * So does one whose tile has left the screen, with this in it.
   */
  private _keepAround = (ev: Event) => {
    if (this._narrow.matches) {
      return;
    }

    const [popover] = ev.composedPath();

    if (
      popover instanceof Element &&
      popover.localName === "wa-popover" &&
      popover !== this._part &&
      around(this).includes(popover) &&
      !hasLeft(popover)
    ) {
      ev.preventDefault();
    }
  };

  private _keyDown = (ev: KeyboardEvent) => {
    this._escaped = ev.key === "Escape";

    // Held down, Enter clicks again and again. And this is gone before the
    // browser gets to Escape, which would close a dialog this is in as well
    if (this._escaped || (ev.key === "Enter" && ev.repeat)) {
      ev.preventDefault();
    }
  };

  private _isOutside(ev: MouseEvent) {
    const [target] = ev.composedPath();

    if (!(target instanceof HTMLDialogElement)) {
      return false;
    }

    const { left, right, top, bottom } = (
      (this._small ? undefined : target.querySelector(".body")) ?? target
    ).getBoundingClientRect();

    return (
      ev.clientX < left ||
      ev.clientX > right ||
      ev.clientY < top ||
      ev.clientY > bottom
    );
  }

  /**
   * The parts close as soon as it's pressed. Let go after that, the press would
   * end on the card below, so this waits for the click.
   */
  private _pressed = (ev: PointerEvent) => {
    this._pressedOutside = this._isOutside(ev);

    if (this._pressedOutside) {
      ev.stopPropagation();
    }
  };

  private _clicked = (ev: MouseEvent) => {
    const closes = ev
      .composedPath()
      .some(
        (el) =>
          el instanceof Element && el.getAttribute("data-dialog") === "close"
      );

    if (closes || (this._pressedOutside && this._isOutside(ev))) {
      this._tell("leave", ev);
    }
  };

  static override styles = css`
    :host {
      --dialog-content-padding: 4px var(--ha-space-4, 16px)
        var(--ha-space-4, 16px);
      position: absolute;
      white-space: normal;
      text-align: start;
      pointer-events: auto;
    }

    /* The same as ha-adaptive-popover, apart from the width and height */
    wa-popover {
      --full-width: var(
        --ha-dialog-width-full,
        min(95vw, var(--safe-width, 100vw))
      );
      --width: min(
        var(--ha-view-sections-column-max-width, 500px),
        var(--full-width)
      );
      --max-width: var(--width);
      --show-duration: var(
        --ha-dialog-show-duration,
        var(--ha-animation-duration-normal, 250ms)
      );
      --wa-color-surface-raised: var(
        --ha-dialog-surface-background,
        var(--card-background-color, var(--ha-color-surface-default))
      );
      --wa-panel-border-radius: var(
        --ha-dialog-border-radius,
        var(--ha-border-radius-3xl)
      );
    }
    wa-popover::part(dialog) {
      pointer-events: auto;
    }
    wa-popover::part(dialog)::backdrop {
      background: none;
    }
    wa-popover::part(body) {
      padding: 0;
      border-color: transparent;
      box-shadow: var(--dialog-box-shadow, var(--wa-shadow-l));
      min-width: var(--width);
      max-width: var(--width);
      /* Never past the edge of the window, however far down it was pressed */
      max-height: min(
        var(
          --ha-dialog-max-height,
          calc(var(--safe-height, 100vh) - var(--ha-space-20, 80px))
        ),
        var(--auto-size-available-height, 100vh)
      );
      overflow: hidden;
      color: var(--primary-text-color);
      backdrop-filter: var(--ha-dialog-surface-backdrop-filter, none);
    }
    .surface {
      display: flex;
      flex-direction: column;
      min-height: 0;
      max-height: inherit;
    }
    .body {
      flex: 1;
      min-height: 0;
      padding: var(--dialog-content-padding);
      overflow: auto;
      overscroll-behavior: contain;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-over": VisualCardsOver;
  }
}
