// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HomeAssistant } from "../ha/types";
import "./options";
import type { VisualCardsOptions } from "./options";
import { OPTIONS_REST } from "./rest";

const ENTITY = "input_select.blinds";

/** As much of Home Assistant's own as the select asks of it. */
class Popover extends HTMLElement {
  public trapFocus = true;

  public autoSize = "vertical";

  public dialog = document.createElement("dialog");

  public constructor() {
    super();
    this.attachShadow({ mode: "open" }).append(this.dialog);
  }
}

// Lit's own properties are on the prototype
Object.assign(Popover.prototype, { trapFocus: false, autoSize: undefined });

customElements.define("wa-popover", Popover);

const callService = vi.fn(async () => ({}));

const hass: HomeAssistant = {
  states: {
    [ENTITY]: {
      entity_id: ENTITY,
      state: "One",
      attributes: { options: ["One", "Two"] },
      last_changed: "",
      last_updated: "",
      context: { id: "", user_id: null, parent_id: null },
    },
  },
  callService,
  formatEntityState: (_stateObj, option) => option ?? "One",
};

let options: VisualCardsOptions;

const over = () => options.renderRoot.querySelector("visual-cards-over");

const click = async (selector: string) => {
  const found = options.renderRoot.querySelector(selector);

  if (!(found instanceof HTMLElement)) {
    throw new Error(`${selector} isn't shown`);
  }

  found.click();
  await options.updateComplete;
};

beforeEach(async () => {
  vi.useFakeTimers();
  callService.mockClear();
  options = document.createElement("visual-cards-options");
  options.config = { entity: ENTITY, expandable: true, expand_mode: "dialog" };
  options.hass = hass;
  document.body.append(options);
  await options.updateComplete;
  await click(".opener");
  await over()?.updateComplete;
  await vi.advanceTimersByTimeAsync(2000);
});

afterEach(() => {
  // The first press after the time in which none counts ends the watch
  vi.advanceTimersByTime(40 + OPTIONS_REST);
  window.dispatchEvent(new PointerEvent("pointerdown"));
  options.remove();
  vi.useRealTimers();
});

it("is gone as soon as an option is picked, so a Stop button works", async () => {
  expect(over()).not.toBeNull();
  await click('.opened [data-option="Two"]');

  expect(callService).toHaveBeenCalledTimes(1);
  expect(over()).toBeNull();
});

it("closes at the end of a press outside, not at its start", async () => {
  const popover = over()?.renderRoot.querySelector("wa-popover");

  if (!(popover instanceof Popover)) {
    throw new Error("there's no popover");
  }

  const outside = { bubbles: true, composed: true, clientX: 900, clientY: 900 };
  popover.dialog.dispatchEvent(new PointerEvent("pointerdown", outside));
  await options.updateComplete;
  expect(over()).not.toBeNull();

  popover.dialog.dispatchEvent(
    new MouseEvent("click", { ...outside, detail: 1 })
  );
  await options.updateComplete;
  expect(over()).toBeNull();
  expect(callService).not.toHaveBeenCalled();
});

it("lets the page scroll while it's open", async () => {
  const popover = over()?.renderRoot.querySelector("wa-popover");
  popover?.dispatchEvent(new Event("wa-show"));
  expect(popover).toBeInstanceOf(Popover);
  expect(document.body.style.overflow).toBe("");

  // Left open, its entry in the history would close the one of the next test
  await click('.opened [data-option="Two"]');
});

it("ends the lock when the card is moved while it's open", async () => {
  options.config = { ...options.config, lock_scroll: true };
  await options.updateComplete;

  const popover = over()?.renderRoot.querySelector("wa-popover");
  popover?.dispatchEvent(new Event("wa-show"));
  expect(document.body.style.overflow).toBe("hidden");

  options.remove();
  expect(document.body.style.overflow).toBe("");
});
