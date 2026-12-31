/**
 * A row that scrolls sideways, also when a mouse drags it. A finger scrolls it
 * by itself, and then the browser sends no click.
 *
 * @module
 */

/** A click wobbles this much without being a drag. */
const WOBBLE = 5;

/** How much of the row fades where there's more. */
const FADE = 36;

type RowEvent = PointerEvent & { currentTarget: HTMLElement };

export class Swipe {
  private _from?: { x: number; scroll: number };

  private _swiped = false;

  public down = (ev: RowEvent) => {
    this._swiped = false;
    this._from =
      ev.pointerType === "mouse" && ev.button === 0
        ? { x: ev.clientX, scroll: ev.currentTarget.scrollLeft }
        : undefined;
  };

  public move = (ev: RowEvent) => {
    if (!this._from) {
      return;
    }

    // Let go outside the window
    if (!ev.buttons) {
      this._from = undefined;

      return;
    }

    const by = ev.clientX - this._from.x;

    if (!this._swiped && Math.abs(by) < WOBBLE) {
      return;
    }

    const row = ev.currentTarget;

    if (!this._swiped) {
      this._swiped = true;
      row.setPointerCapture(ev.pointerId);
    }

    row.scrollLeft = this._from.scroll - by;
  };

  public up = () => {
    this._from = undefined;
  };

  /** The click that ends a drag is for no option. Enter and Space count none. */
  public click = {
    capture: true,
    handleEvent: (ev: MouseEvent) => {
      if (this._swiped && ev.detail !== 0) {
        ev.stopPropagation();
        ev.preventDefault();
      }

      this._swiped = false;
    },
  };
}

/** Fades the sides of the row that have more to show. */
export const fadeRow = (row: HTMLElement) => {
  const hidden = row.scrollWidth - row.clientWidth;

  const left =
    getComputedStyle(row).direction === "rtl"
      ? hidden + row.scrollLeft
      : row.scrollLeft;

  row.classList.toggle("more-left", left > 1);
  row.classList.toggle("more-right", hidden - left > 1);
};

/**
 * Brings an option into the row, clear of the fade, without scrolling the page.
 * Browsers leave one that has the focus partly out of sight.
 */
export const showInRow = (row: HTMLElement, option: HTMLElement) => {
  const outer = row.getBoundingClientRect();
  const inner = option.getBoundingClientRect();

  if (inner.left < outer.left + FADE || inner.right > outer.right - FADE) {
    row.scrollLeft +=
      inner.left + inner.width / 2 - (outer.left + outer.width / 2);
  }
};
