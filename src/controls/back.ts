/**
 * The browser's back button closes what's open over the page, as it does Home
 * Assistant's own dialogs. For that, what's open has an entry of its own in the
 * history, which goes again however it closes.
 *
 * @module
 */

const KEY = "visualSelect";

/**
 * On the entry below it, in place of what a dialog of Home Assistant keeps
 * there. Home Assistant would close that dialog on the way back to it.
 */
const BELOW = "visualSelectBelow";

let close: (() => void) | undefined;

/** Waits for the entry to go. */
let gone: (() => void) | undefined;

/** Not when a dialog of Home Assistant opened on top, which has its own. */
export const onEntry = () => Boolean(history.state?.[KEY]);

const popped = () => {
  if (onEntry()) {
    // Forward to it, or back to one a view change left: nothing is open there
    if (!close) {
      history.back();
    }

    return;
  }

  const closing = close;
  const left = gone;
  close = undefined;
  gone = undefined;

  const below: unknown = history.state?.[BELOW];

  if (below) {
    if (closing || left) {
      history.replaceState(below, "");
    } else {
      // A view change left this one too, and its dialog is gone
      history.back();
    }
  }

  closing?.();
  left?.();
};

/** Once, when the page loads. */
export const watchBack = () => {
  window.addEventListener("popstate", popped);

  // Reloaded while it was open
  if (onEntry()) {
    history.back();
  }
};

/** Calls `closed` when the person goes back. */
export const openEntry = (closed: () => void) => {
  close = closed;

  if (history.state?.dialog) {
    history.replaceState({ [BELOW]: history.state }, "");
  }

  history.pushState({ [KEY]: true }, "");
};

/** Closed another way. Resolves once the history is as it was. */
export const closeEntry = async (closed: () => void) => {
  if (close !== closed) {
    return;
  }

  close = undefined;

  if (!onEntry()) {
    return;
  }

  await new Promise<void>((resolve) => {
    gone = resolve;
    history.back();
  });
};
