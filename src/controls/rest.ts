/**
 * Just after something opens or closes, other things are under the finger than
 * a moment ago, also on the cards below. No press counts then, anywhere on the
 * page. Scrolling still works, and so does what has `data-always`: a stray Stop
 * only stops a blind, a missed one can't be made up for.
 *
 * @module
 */

/** How long, in milliseconds. */
export const REST = 400;

/** For options that just appeared, longer than a slow double press takes. */
export const OPTIONS_REST = 600;

/**
 * A press's clock and the page's can drift apart while a device sleeps. Never
 * longer than this by the page's own.
 */
const LONGEST = 2000;

const PRESSES = [
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "touchstart",
  "touchend",
  "click",
  "keydown",
] as const;

let since = -LONGEST;

/** Until then nobody has seen what changed, which can take a while. */
let painted = true;

/** The options that just appeared. */
let appeared: Element | undefined;

/** The press going on started too early, so all of it is ignored. */
let ignored = false;

const stop = (ev: Event) => {
  ev.stopImmediatePropagation();

  const [target] = ev.composedPath();

  // Links and switches act on the click itself, and mousedown moves the focus.
  // The browser's own slider moves on the touch. Other touches keep scrolling
  // the page
  if (
    ["click", "keydown", "mousedown"].includes(ev.type) ||
    (ev.type === "touchstart" &&
      (target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement))
  ) {
    ev.preventDefault();
  }
};

/** When it was pressed: on a slow device it's handled long after. */
const within = (ev: Event, rest: number) =>
  ev.timeStamp - since < rest &&
  (!painted || performance.now() - since < LONGEST);

const watch = (ev: Event) => {
  const path = ev.composedPath();

  if (
    path.some((el) => el instanceof Element && el.hasAttribute("data-always"))
  ) {
    return;
  }

  const early = within(
    ev,
    appeared && path.includes(appeared) ? OPTIONS_REST : REST
  );

  if (ev instanceof KeyboardEvent) {
    if (early && (ev.key === "Enter" || ev.key === " ")) {
      stop(ev);
    }

    return;
  }

  if (ev.type === "pointerdown") {
    ignored = early;

    if (!within(ev, OPTIONS_REST)) {
      appeared = undefined;

      for (const type of PRESSES) {
        window.removeEventListener(type, watch, true);
      }

      return;
    }
  }

  // A click without a pointer comes from the keyboard or a script
  const pressed =
    !(ev instanceof MouseEvent) || ev.type !== "click" || ev.detail;

  // The end of a press from before belongs to whoever saw it start
  if ((ignored && pressed) || (early && ev.type === "click")) {
    stop(ev);
  }
};

/** Starts the time in which no press counts. `options` take none for longer. */
export const restPresses = (options?: Element) => {
  const from = performance.now();
  since = from;
  appeared = options;
  painted = false;

  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (since === from) {
        since = performance.now();
        painted = true;
      }
    })
  );

  for (const type of PRESSES) {
    window.addEventListener(type, watch, { capture: true, passive: false });
  }
};
