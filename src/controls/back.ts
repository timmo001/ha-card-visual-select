/**
 * The browser's back button closes what's open over the page, as it does Home
 * Assistant's own dialogs. For that, what's open has an entry of its own in the
 * history, which goes again however it closes.
 *
 * @module
 */

const KEY = "visualSelect";

let close: (() => void) | undefined;

const onEntry = () => Boolean(history.state?.[KEY]);

const popped = () => {
  if (onEntry()) {
    // Forward to it, or back to one a view change left: nothing is open there
    if (!close) {
      history.back();
    }

    return;
  }

  const closing = close;
  close = undefined;
  closing?.();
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

  await new Promise((resolve) => {
    window.addEventListener("popstate", resolve, { once: true });
    history.back();
  });
};
