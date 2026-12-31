// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HomeAssistant } from "../ha/types";
import "./options";
import type { SelectConfig, VisualCardsOptions } from "./options";
import { DOUBLE_TAP, HOLD } from "./press";
import { OPTIONS_REST } from "./rest";

const ENTITY = "input_select.blinds";

const callService = vi.fn(async () => ({}));
const action = vi.fn();

let control: VisualCardsOptions;

const hassWith = (
  state: string,
  options = ["One", "Two", "Three"]
): HomeAssistant => ({
  states: {
    [ENTITY]: {
      entity_id: ENTITY,
      state,
      attributes: { options },
      last_changed: "",
      last_updated: "",
      context: { id: "", user_id: null, parent_id: null },
    },
  },
  callService,
  formatEntityState: (_stateObj, option) => option ?? state,
});

const report = async (state: string, options?: string[]) => {
  control.hass = hassWith(state, options);
  await control.updateComplete;
};

const show = async (config: Partial<SelectConfig>) => {
  control.config = { entity: ENTITY, ...config };
  await control.updateComplete;
};

const find = (selector: string, root: ParentNode = control.renderRoot) => {
  const found = root.querySelector(selector);

  if (!(found instanceof HTMLElement)) {
    throw new Error(`${selector} isn't shown`);
  }

  return found;
};

const button = (option: string) => find(`[data-option="${option}"]`);

const send = (target: HTMLElement, type: string, init: PointerEventInit = {}) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      composed: true,
      cancelable: true,
      isPrimary: true,
      detail: type === "click" ? 1 : 0,
      ...init,
    })
  );

/** As a mouse or a finger does it, with the click browsers send at its end. */
const press = async (target: HTMLElement, time = 50) => {
  send(target, "pointerdown");
  await vi.advanceTimersByTimeAsync(time);
  send(target, "pointerup");
  send(target, "click");
  await control.updateComplete;
};

const wait = async (time: number) => {
  await vi.advanceTimersByTimeAsync(time);
  await control.updateComplete;
};

const isShown = (selector: string) =>
  control.renderRoot.querySelector(selector) !== null;

beforeEach(async () => {
  vi.useFakeTimers();
  callService.mockClear();
  action.mockClear();
  control = document.createElement("visual-cards-options");
  control.config = { entity: ENTITY };
  control.hass = hassWith("One");
  control.addEventListener("hass-action", action);
  document.body.append(control);
  await control.updateComplete;
});

afterEach(() => {
  // The first press after the time in which none counts ends the watch
  vi.advanceTimersByTime(40 + OPTIONS_REST);
  window.dispatchEvent(new PointerEvent("pointerdown"));
  control.remove();
  vi.useRealTimers();
});

describe("a hold", () => {
  beforeEach(() => show({ option_hold_action: { action: "more-info" } }));

  it("runs its action when it's let go, and never picks", async () => {
    send(button("Two"), "pointerdown");
    await wait(HOLD + 100);
    expect(action).not.toHaveBeenCalled();

    send(button("Two"), "pointerup");
    send(button("Two"), "click");
    await wait(3_000);

    expect(action).toHaveBeenCalledTimes(1);
    expect(callService).not.toHaveBeenCalled();
  });

  it("does nothing once it moved away, also when it comes back", async () => {
    send(button("Two"), "pointerdown", { clientX: 10 });
    await wait(HOLD + 100);
    send(button("Two"), "pointermove", { clientX: 40 });
    send(button("Two"), "pointermove", { clientX: 10 });
    send(button("Two"), "pointerup", { clientX: 10 });
    send(button("Two"), "click", { clientX: 10 });
    await wait(3_000);

    expect(action).not.toHaveBeenCalled();
    expect(callService).not.toHaveBeenCalled();
  });

  it("does nothing on an option that went meanwhile", async () => {
    send(button("Two"), "pointerdown");
    await wait(HOLD + 100);
    await report("One", ["One", "Three"]);
    send(button("Two"), "pointerup");
    send(button("Two"), "click");
    await wait(3_000);

    expect(action).not.toHaveBeenCalled();
    expect(callService).not.toHaveBeenCalled();
  });

  it("does nothing in the editor's preview", async () => {
    control.preview = true;
    await control.updateComplete;
    await press(button("Two"), HOLD + 100);
    await wait(3_000);

    expect(action).not.toHaveBeenCalled();
    expect(callService).not.toHaveBeenCalled();
  });

  it("leaves a tap as it was", async () => {
    await press(button("Two"));

    expect(callService).toHaveBeenCalledTimes(1);
    expect(action).not.toHaveBeenCalled();
  });
});

describe("a double tap with an action", () => {
  beforeEach(() =>
    show({
      option_double_tap_action: { action: "more-info" },
      option_hold_action: { action: "more-info" },
      selected_tap_action: { action: "toggle" },
      expandable: true,
      expanded: true,
    })
  );

  it("runs it and never picks, nor does a third tap", async () => {
    await press(button("Two"));
    await wait(100);
    await press(button("Two"));
    expect(action).toHaveBeenCalledTimes(1);

    await wait(100);
    await press(button("Two"));
    await wait(3_000);

    expect(action).toHaveBeenCalledTimes(1);
    expect(callService).not.toHaveBeenCalled();
  });

  it("doesn't pick when the second one is let go late", async () => {
    await press(button("Two"));
    await wait(DOUBLE_TAP - 100);
    await press(button("Two"), 300);
    await wait(3_000);

    expect(action).toHaveBeenCalledTimes(1);
    expect(callService).not.toHaveBeenCalled();
  });

  it("doesn't pick when the second one is held", async () => {
    await press(button("Two"));
    await wait(100);
    await press(button("Two"), HOLD + 100);
    await wait(3_000);

    expect(action).toHaveBeenCalledTimes(1);
    expect(callService).not.toHaveBeenCalled();
  });

  it("makes a single tap pick once, after it waited", async () => {
    await press(button("Two"));
    await wait(DOUBLE_TAP - 10);
    expect(callService).not.toHaveBeenCalled();

    await wait(20);
    expect(callService).toHaveBeenCalledTimes(1);
    expect(isShown(".opened")).toBe(false);
  });

  it("picks only the last of two options", async () => {
    await press(button("Two"));
    await wait(100);
    await press(button("Three"));
    await wait(3_000);

    expect(callService).toHaveBeenCalledTimes(1);
    expect(callService).toHaveBeenCalledWith(
      "input_select",
      "select_option",
      { option: "Three" },
      { entity_id: ENTITY }
    );
  });

  it("drops a tap that waits when the list closes", async () => {
    await press(button("Two"));
    find(".closer").dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    await wait(3_000);

    expect(isShown(".opened")).toBe(false);
    expect(callService).not.toHaveBeenCalled();
  });

  it("drops a tap that waits when the option is picked elsewhere", async () => {
    await press(button("Two"));
    await report("Two");
    await wait(3_000);

    expect(callService).not.toHaveBeenCalled();
    expect(action).not.toHaveBeenCalled();
  });

  it("isn't there for the keyboard, which picks at once", async () => {
    button("Two").click();

    expect(callService).toHaveBeenCalledTimes(1);
  });
});

describe("the question before a pick", () => {
  const answers = () => {
    const question = find("visual-cards-question");

    if (!question.shadowRoot) {
      throw new Error("The question isn't drawn");
    }

    return question.shadowRoot;
  };

  const answer = async (selector: ".yes" | ".no") => {
    await wait(40 + OPTIONS_REST);
    await press(find(selector, answers()));
  };

  describe.each(["inline", "dialog"] as const)("%s", (expand_mode) => {
    beforeEach(async () => {
      await show({ confirmation: true, expandable: true, expand_mode });
      find(".opener").click();
      await wait(40 + OPTIONS_REST);
      await press(button("Two"));
    });

    it("sends once after a yes, and nothing looks picked before", async () => {
      expect(callService).not.toHaveBeenCalled();
      expect(button("Two").getAttribute("aria-checked")).toBe("false");

      await answer(".yes");

      expect(callService).toHaveBeenCalledTimes(1);
      expect(isShown("visual-cards-question")).toBe(false);
      expect(isShown(".opened")).toBe(false);
    });

    it("leaves everything as it was after a no", async () => {
      await answer(".no");

      // The second tap of a double one lands on the option below
      await press(button("Two"));
      await wait(3_000);

      expect(callService).not.toHaveBeenCalled();
      expect(isShown("visual-cards-question")).toBe(false);
      expect(isShown(".opened")).toBe(true);
      expect(button("One").getAttribute("aria-checked")).toBe("true");
    });

    it("takes Escape for a no", async () => {
      find("dialog", answers()).dispatchEvent(
        new Event("cancel", { cancelable: true })
      );
      await wait(3_000);

      expect(callService).not.toHaveBeenCalled();
      expect(isShown("visual-cards-question")).toBe(false);
      expect(isShown(".opened")).toBe(true);
    });

    it("takes no answer just after it appears", async () => {
      await press(find(".yes", answers()));
      await wait(3_000);

      expect(callService).not.toHaveBeenCalled();
      expect(isShown("visual-cards-question")).toBe(true);
    });

    it.each([
      ["is gone", () => report("One", ["One", "Three"])],
      ["is picked elsewhere", () => report("Two")],
      ["can't be picked", () => report("unavailable")],
    ])("goes away when the option %s", async (_what, happens) => {
      await happens();
      await wait(3_000);

      expect(isShown("visual-cards-question")).toBe(false);
      expect(callService).not.toHaveBeenCalled();
    });
  });

  it("comes only for the options that ask", async () => {
    await show({
      confirmation: true,
      options: [{ option: "Two", confirmation: false }],
    });
    await press(button("Two"));
    expect(callService).toHaveBeenCalledTimes(1);

    await show({ options: [{ option: "Three", confirmation: "Sure?" }] });
    await press(button("Three"));
    expect(callService).toHaveBeenCalledTimes(1);
    expect(isShown("visual-cards-question")).toBe(true);
  });
});
