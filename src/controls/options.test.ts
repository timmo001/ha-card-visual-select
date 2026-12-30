// @vitest-environment happy-dom
import type { HassEntity } from "home-assistant-js-websocket";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HomeAssistant } from "../ha/types";
import "./options";
import type { VisualCardsOptions } from "./options";

const ENTITY = "input_select.blinds";

const callService = vi.fn(async () => ({}));

let options: VisualCardsOptions;
let actions: number;

const hassWith = (state: string): HomeAssistant => {
  const stateObj: HassEntity = {
    entity_id: ENTITY,
    state,
    attributes: { options: ["One", "Two", "Three"] },
    last_changed: "",
    last_updated: "",
    context: { id: "", user_id: null, parent_id: null },
  };

  return {
    states: { [ENTITY]: stateObj },
    callService,
    formatEntityState: (_stateObj, option) => option ?? state,
  };
};

const report = async (state: string) => {
  options.hass = hassWith(state);
  await options.updateComplete;
};

const button = (option: string) => {
  const found = options.renderRoot.querySelector(`[data-option="${option}"]`);

  if (!(found instanceof HTMLElement)) {
    throw new Error(`${option} isn't shown`);
  }

  return found;
};

const press = (key: string) =>
  options.shadowRoot?.activeElement?.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
  );

beforeEach(async () => {
  vi.useFakeTimers();
  callService.mockClear();
  actions = 0;
  options = document.createElement("visual-cards-options");
  options.config = {
    entity: ENTITY,
    selected_tap_action: { action: "perform-action" },
  };
  options.hass = hassWith("One");
  options.addEventListener("hass-action", () => {
    actions += 1;
  });
  document.body.append(options);
  await options.updateComplete;
});

afterEach(() => {
  options.remove();
  vi.useRealTimers();
});

describe("the arrow keys", () => {
  it("move the focus and pick nothing, however slowly", async () => {
    button("One").focus();

    for (const option of ["Two", "Three", "One", "Two"]) {
      press("ArrowRight");
      await vi.advanceTimersByTimeAsync(5_000);

      expect(options.shadowRoot?.activeElement).toBe(button(option));
    }

    expect(callService).not.toHaveBeenCalled();
    expect(button("One").getAttribute("aria-checked")).toBe("true");
  });
});

describe("a tap", () => {
  it("picks an option once", () => {
    button("Two").click();

    expect(callService).toHaveBeenCalledTimes(1);
    expect(callService).toHaveBeenCalledWith(
      "input_select",
      "select_option",
      { option: "Two" },
      { entity_id: ENTITY }
    );
  });

  it("runs the action on the picked option", () => {
    button("One").click();

    expect(actions).toBe(1);
    expect(callService).not.toHaveBeenCalled();
  });

  it("goes back to the old option while the new one is pending", () => {
    button("Two").click();
    button("One").click();

    expect(callService).toHaveBeenCalledTimes(2);
    expect(actions).toBe(0);
  });
});

describe("a double tap", () => {
  it("counts once while the pick is pending", async () => {
    button("Two").click();
    await vi.advanceTimersByTimeAsync(150);
    button("Two").click();
    await vi.advanceTimersByTimeAsync(3_000);
    button("Two").click();

    expect(callService).toHaveBeenCalledTimes(1);
    expect(actions).toBe(0);
  });

  it("counts once for a second, however soon the pick is confirmed", async () => {
    button("Two").click();
    await vi.advanceTimersByTimeAsync(50);
    await report("Two");
    await vi.advanceTimersByTimeAsync(900);
    button("Two").click();

    expect(callService).toHaveBeenCalledTimes(1);
    expect(actions).toBe(0);

    await vi.advanceTimersByTimeAsync(100);
    button("Two").click();

    expect(callService).toHaveBeenCalledTimes(1);
    expect(actions).toBe(1);
  });

  it("runs the picked option's action once", async () => {
    button("One").click();
    await vi.advanceTimersByTimeAsync(150);
    button("One").click();

    expect(actions).toBe(1);
  });

  it("doesn't hold back another try after a pick that sprang back", async () => {
    button("Two").click();
    await vi.advanceTimersByTimeAsync(5_000);
    button("Two").click();

    expect(callService).toHaveBeenCalledTimes(2);
  });
});
