/**
 * Tap, hold and double tap, with the times of the frontend's own
 * `action-handler-directive.ts`, which a custom card can't use. As there, a
 * hold counts when it's let go and a tap only waits for a second one when a
 * double tap does something.
 *
 * Stricter than there, as a tap can move motors: a press that was held, that
 * moved away or that's the second of two is never a tap.
 *
 * @module
 */
import { restPresses } from "./rest";

/** How long a press takes to be a hold, in milliseconds. */
export const HOLD = 500;

/** How long a tap waits for a second one. */
export const DOUBLE_TAP = 250;

/** How far a finger wanders without dragging, in pixels. */
const SLOP = 10;

/** The click of a press that was held comes right after it's let go. */
const CLICK_WITHIN = 1000;

export type PressKind = "tap" | "hold" | "double_tap";

export type PressedEvent = PointerEvent & { currentTarget: HTMLElement };

/** What a button stood for: in the meantime it can be drawn as another one. */
interface Pressed {
  target: HTMLElement;
  option?: string;
  picked: string | null;
}

interface Down extends Pressed {
  at: number;
  x: number;
  y: number;
  left: number;
  top: number;
  moved: boolean;
}

const pressedNow = (target: HTMLElement): Pressed => ({
  target,
  option: target.dataset.option,
  picked: target.getAttribute("aria-checked"),
});

const isThere = ({ target, option }: Pressed) =>
  target.isConnected &&
  !target.matches(":disabled") &&
  target.dataset.option === option;

export class Press {
  private _down?: Down;

  /** Shows that it's been held for long enough. */
  private _cue?: ReturnType<typeof setTimeout>;

  private _heldUntil = -CLICK_WITHIN;

  private _waiting?: Pressed & { timer: ReturnType<typeof setTimeout> };

  /** A press on the same button began while its first tap still waited. */
  private _second?: HTMLElement;

  /** `counts` says which of the two do something now, beside a tap. */
  constructor(
    private readonly _counts: () => { hold: boolean; doubleTap: boolean },
    private readonly _run: (
      kind: PressKind,
      target: HTMLElement,
      ev: Event
    ) => void
  ) {}

  /** Forgets every press that's going on. */
  public clear(): void {
    this._endCue();
    this._down = undefined;
    this._second = undefined;
    this._stopWaiting();
  }

  public down = (ev: PressedEvent) => {
    this._endCue();
    this._down = undefined;
    this._second = undefined;
    this._heldUntil = -CLICK_WITHIN;

    const target = ev.currentTarget;

    if (this._waiting?.target === target) {
      // It's let go before anything is known about this one
      this._stopWaiting();
      this._second = target;
    }

    // A second finger, or another button of the mouse
    if (!ev.isPrimary || ev.button !== 0 || !this._counts().hold) {
      return;
    }

    const { left, top } = target.getBoundingClientRect();

    this._down = {
      ...pressedNow(target),
      at: ev.timeStamp,
      x: ev.clientX,
      y: ev.clientY,
      left,
      top,
      moved: false,
    };
    this._cue = setTimeout(() => {
      if (this._down && !this._scrolled(this._down)) {
        target.toggleAttribute("data-held", true);
      }
    }, HOLD);
  };

  public move = (ev: PressedEvent) => {
    if (
      this._down &&
      Math.hypot(ev.clientX - this._down.x, ev.clientY - this._down.y) > SLOP
    ) {
      this.leave();
    }
  };

  /** Off the button, or the browser took the touch over to scroll. */
  public leave = () => {
    if (this._down) {
      this._down.moved = true;
    }

    this._endCue();
  };

  public up = (ev: PressedEvent) => {
    const down = this._down;
    this._endCue();
    this._down = undefined;

    // By the clock of the presses: a timer runs late on a busy page
    if (!down || ev.timeStamp - down.at < HOLD) {
      return;
    }

    this._second = undefined;
    this._heldUntil = ev.timeStamp;

    if (!down.moved && !this._scrolled(down) && isThere(down)) {
      this._extra("hold", down.target, ev);
    }
  };

  /** Without this, a touch that was held still clicks in some browsers. */
  public touchEnd = (ev: TouchEvent) => {
    if (this._wasHeld(ev) && ev.cancelable) {
      ev.preventDefault();
    }
  };

  /** Holding opens no menu where it does something else. */
  public menu = (ev: Event) => {
    if (this._counts().hold) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  };

  public click = (ev: MouseEvent & { currentTarget: HTMLElement }) => {
    const target = ev.currentTarget;

    // Enter, Space and scripts count no clicks, and can't be held or doubled
    if (!ev.detail) {
      this._stopWaiting();
      this._run("tap", target, ev);

      return;
    }

    if (this._wasHeld(ev)) {
      this._heldUntil = -CLICK_WITHIN;

      return;
    }

    const second = this._second === target || this._waiting?.target === target;
    this._second = undefined;
    // On another button, the last tap is the one that's meant
    this._stopWaiting();

    if (!this._counts().doubleTap) {
      this._run("tap", target, ev);
    } else if (second) {
      this._extra("double_tap", target, ev);
    } else {
      this._wait(target, ev);
    }
  };

  private _wait(target: HTMLElement, ev: Event) {
    const pressed = pressedNow(target);

    this._waiting = {
      ...pressed,
      timer: setTimeout(() => {
        this._waiting = undefined;

        // Picked from elsewhere meanwhile, the tap would mean something else
        if (
          isThere(pressed) &&
          target.getAttribute("aria-checked") === pressed.picked
        ) {
          this._run("tap", target, ev);
        }
      }, DOUBLE_TAP),
    };
  }

  private _stopWaiting() {
    clearTimeout(this._waiting?.timer);
    this._waiting = undefined;
  }

  /** What it opens comes under the finger, and a third tap isn't a pick. */
  private _extra(kind: PressKind, target: HTMLElement, ev: Event) {
    restPresses();
    this._run(kind, target, ev);
  }

  private _wasHeld(ev: Event) {
    return ev.timeStamp - this._heldUntil < CLICK_WITHIN;
  }

  private _scrolled({ target, left, top }: Down) {
    const now = target.getBoundingClientRect();

    return Math.hypot(now.left - left, now.top - top) > SLOP;
  }

  private _endCue() {
    clearTimeout(this._cue);
    this._down?.target.toggleAttribute("data-held", false);
  }
}
