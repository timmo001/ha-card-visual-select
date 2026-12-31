// @vitest-environment happy-dom
import type { HassEntity } from "home-assistant-js-websocket";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HomeAssistant } from "../ha/types";
import "./options";
import type { SelectConfig, VisualCardsOptions } from "./options";
import { OPTIONS_REST, REST } from "./rest";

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
  // The first press after the time in which none counts ends the watch
  vi.advanceTimersByTime(40 + OPTIONS_REST);
  window.dispatchEvent(new PointerEvent("pointerdown"));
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

describe("Enter", () => {
  it("clicks once, however long it's held", () => {
    button("Two").focus();

    const held = new KeyboardEvent("keydown", {
      key: "Enter",
      repeat: true,
      bubbles: true,
      cancelable: true,
    });

    button("Two").dispatchEvent(held);

    expect(held.defaultPrevented).toBe(true);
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
});

describe("every way to show", () => {
  it.each(["grid", "row", "list", "chips"] as const)(
    "%s is one group that picks once",
    async (layout) => {
      options.config = { entity: ENTITY, layout };
      await options.updateComplete;

      const all = [...options.renderRoot.querySelectorAll("[role=radio]")];

      expect(
        options.renderRoot.querySelectorAll("[role=radiogroup]")
      ).toHaveLength(1);
      expect(all.map((option) => option.getAttribute("aria-checked"))).toEqual([
        "true",
        "false",
        "false",
      ]);

      button("One").focus();
      press("ArrowDown");
      expect(options.shadowRoot?.activeElement).toBe(button("Two"));
      expect(callService).not.toHaveBeenCalled();

      button("Two").click();
      expect(callService).toHaveBeenCalledTimes(1);
    }
  );

  it("always shows a name or a picture, and says the name", async () => {
    options.config = {
      entity: ENTITY,
      show_label: false,
      options: [{ option: "One", icon: "mdi:sofa" }],
    };
    await options.updateComplete;

    expect(button("One").textContent.trim()).toBe("");
    expect(button("One").getAttribute("aria-label")).toBe("One");
    expect(button("Two").textContent.trim()).toBe("Two");

    options.config = { ...options.config, show_picture: false };
    await options.updateComplete;

    expect(button("One").textContent.trim()).toBe("One");
    expect(button("One").querySelector("ha-icon")).toBeNull();
  });
});

describe("a row dragged by the mouse", () => {
  const pointer = (type: string, clientX: number) =>
    button("Two").dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerType: "mouse",
        buttons: type === "pointerup" ? 0 : 1,
        clientX,
      })
    );

  const click = (detail: number) =>
    button("Two").dispatchEvent(
      new MouseEvent("click", { bubbles: true, detail })
    );

  const drag = (by: number) => {
    pointer("pointerdown", 100);
    pointer("pointermove", 100 + by);
    pointer("pointerup", 100 + by);
  };

  beforeEach(async () => {
    options.config = { entity: ENTITY, layout: "row" };
    await options.updateComplete;

    const row = options.renderRoot.querySelector(".row");

    if (row) {
      row.setPointerCapture = () => undefined;
    }
  });

  it("picks nothing", () => {
    drag(-40);
    click(1);

    expect(callService).not.toHaveBeenCalled();
  });

  it("still picks with a click that wobbles", () => {
    drag(3);
    click(1);

    expect(callService).toHaveBeenCalledTimes(1);
  });

  it("still picks with the keyboard after a drag", () => {
    drag(-40);
    click(0);

    expect(callService).toHaveBeenCalledTimes(1);
  });
});

describe("one that can be closed", () => {
  const find = (selector: string) => {
    const found = options.renderRoot.querySelector(selector);

    return found instanceof HTMLElement ? found : undefined;
  };

  const shown = () =>
    [...options.renderRoot.querySelectorAll("[role=radio]")].map((radio) =>
      radio.getAttribute("data-option")
    );

  const show = async (config: Partial<SelectConfig>) => {
    options.config = { entity: ENTITY, expandable: true, ...config };
    await options.updateComplete;
  };

  const tap = async (element: HTMLElement | undefined) => {
    element?.click();
    await options.updateComplete;
  };

  /** Two frames, until the options are painted, and the time after that. */
  const rest = () => vi.advanceTimersByTimeAsync(40 + OPTIONS_REST);

  describe.each(["inline", "dialog"] as const)("%s", (expand_mode) => {
    beforeEach(() => show({ expand_mode }));

    it("sends nothing by opening, scrolling and closing", async () => {
      expect(shown()).toEqual([]);
      await tap(find(".opener"));
      expect(shown()).toEqual(["One", "Two", "Three"]);
      await rest();

      find(".opened")?.dispatchEvent(new Event("scroll"));
      find(".opened")?.dispatchEvent(new WheelEvent("wheel", { deltaY: 90 }));
      await tap(find(".closer"));

      expect(shown()).toEqual([]);
      expect(callService).not.toHaveBeenCalled();
      expect(actions).toBe(0);
    });

    it("takes no press just after opening or closing", async () => {
      const elsewhere = vi.fn();
      document.body.addEventListener("click", elsewhere);

      await tap(find(".opener"));
      elsewhere.mockClear();
      await vi.advanceTimersByTimeAsync(REST - 10);
      document.body.click();
      expect(elsewhere).not.toHaveBeenCalled();

      // The options themselves wait longer
      await vi.advanceTimersByTimeAsync(50);
      document.body.click();
      expect(elsewhere).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(OPTIONS_REST - REST - 50);
      await tap(button("Two"));
      expect(callService).not.toHaveBeenCalled();
      expect(shown()).toHaveLength(3);

      await vi.advanceTimersByTimeAsync(50);
      elsewhere.mockClear();
      await tap(button("Two"));
      expect(callService).toHaveBeenCalledTimes(1);
      expect(shown()).toEqual([]);
      expect(elsewhere).toHaveBeenCalledTimes(1);

      // Nor does what's below it on the page
      await tap(find(".opener"));
      document.body.click();
      expect(shown()).toEqual([]);
      expect(elsewhere).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(40 + REST);
      await tap(find(".opener"));
      expect(shown()).toHaveLength(3);
      document.body.removeEventListener("click", elsewhere);
    });

    it("ignores all of a press that starts too early", async () => {
      await tap(find(".opener"));

      const send = (type: string, detail = 1) =>
        button("Two").dispatchEvent(
          new PointerEvent(type, { bubbles: true, composed: true, detail })
        );

      send("pointerdown");
      await rest();
      send("pointerup");
      send("click");
      expect(callService).not.toHaveBeenCalled();

      send("pointerdown");
      send("pointerup");
      send("click");
      expect(callService).toHaveBeenCalledTimes(1);
    });

    it("ignores an early press that's handled late", async () => {
      await tap(find(".opener"));

      const early = new MouseEvent("click", {
        bubbles: true,
        composed: true,
        detail: 1,
      });

      await vi.advanceTimersByTimeAsync(1_500);
      button("Two").dispatchEvent(early);
      expect(callService).not.toHaveBeenCalled();
    });

    it("takes presses again when their clock is behind the page's", async () => {
      await tap(find(".opener"));

      const behind = new MouseEvent("click", {
        bubbles: true,
        composed: true,
        detail: 1,
      });

      await vi.advanceTimersByTimeAsync(2_100);
      button("Two").dispatchEvent(behind);
      expect(callService).toHaveBeenCalledTimes(1);
    });

    it("says what's picked and moves the focus there and back", async () => {
      const opener = find(".opener");

      expect(opener?.getAttribute("aria-label")).toContain("One");
      expect(opener?.getAttribute("aria-expanded")).toBe("false");
      await tap(opener);
      expect(options.shadowRoot?.activeElement).toBe(button("One"));

      await rest();
      await tap(button("Three"));
      expect(options.shadowRoot?.activeElement).toBe(find(".opener"));
      expect(find(".opener")?.getAttribute("aria-label")).toContain("Three");
    });

    it("says so when nothing it knows is picked", async () => {
      await report("Party");
      expect(find(".opener")?.textContent).toContain("Party");

      await report("unknown");
      expect(find(".opener")?.textContent).toContain("unknown");
      expect(find(".picked")).toBeUndefined();
    });

    it("stays shut in the editor's preview", async () => {
      options.preview = true;
      await tap(find(".opener"));

      expect(shown()).toEqual([]);
    });
  });

  it("closes with Escape in place, and sends nothing", async () => {
    await show({});
    await tap(find(".opener"));
    press("Escape");
    await options.updateComplete;

    expect(shown()).toEqual([]);
    expect(callService).not.toHaveBeenCalled();
  });

  it("closes with a tap outside, which sends nothing", async () => {
    await show({ expand_mode: "dialog" });
    await tap(find(".opener"));
    await rest();

    find("dialog")?.dispatchEvent(new PointerEvent("pointerdown"));
    await tap(find("dialog"));

    expect(shown()).toEqual([]);
    expect(callService).not.toHaveBeenCalled();
  });

  it("stays open after a pick when asked to", async () => {
    await show({ close_on_select: false });
    await tap(find(".opener"));
    await rest();
    await tap(button("Two"));

    expect(callService).toHaveBeenCalledTimes(1);
    expect(shown()).toHaveLength(3);
  });

  it("starts open in place, but never over the page", async () => {
    await show({ expanded: true });
    expect(shown()).toHaveLength(3);

    await show({ expanded: true, expand_mode: "dialog" });
    expect(shown()).toEqual([]);
  });

  it("keeps the first options, which pick, and one box for the rest", async () => {
    await show({ collapsed_count: 1 });
    expect(shown()).toEqual(["One"]);
    expect(find(".opener")?.textContent.trim()).toBe("2 more");

    await report("Three");
    expect(find(".opener")?.textContent.trim()).toBe("Three");

    await tap(button("One"));
    expect(callService).toHaveBeenCalledTimes(1);
    expect(shown()).toEqual(["One"]);
  });

  it("has nothing to open when every option is shown", async () => {
    await show({ collapsed_count: 3 });

    expect(shown()).toHaveLength(3);
    expect(find(".opener")).toBeUndefined();
  });
});
