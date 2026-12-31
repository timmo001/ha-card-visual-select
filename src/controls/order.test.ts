// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HistoryStates, HomeAssistant } from "../ha/types";
import "./options";
import type { SelectConfig, VisualCardsOptions } from "./options";
import { usageOf } from "./order";
import { OPTIONS_REST } from "./rest";

const ENTITY = "input_select.scene";
const START = Date.UTC(2026, 11, 31, 12);
const HISTORY = ["One", "Three", "Two", "Three", "Two", "Three", "Four"];

const callService = vi.fn(async () => ({}));
const callWS = vi.fn<() => Promise<HistoryStates>>();

let options: VisualCardsOptions;
let list: string[];
let state: string;
let season: string;

const rows = (states: string[]) => ({
  [ENTITY]: states.map((s, index) => ({
    s,
    lu: START / 1000 - 1000 + index,
  })),
});

const hassNow = (): HomeAssistant => {
  const entity = (value: string, attributes = {}) => ({
    entity_id: "",
    state: value,
    attributes,
    last_changed: new Date().toISOString(),
    last_updated: "",
    context: { id: "", user_id: null, parent_id: null },
  });

  return {
    states: {
      [ENTITY]: entity(state, { options: list }),
      "sensor.season": entity(season),
    },
    callService,
    callWS,
    formatEntityState: (_stateObj, option) => option ?? state,
  };
};

const report = async (next: string) => {
  state = next;
  options.hass = hassNow();
  await options.updateComplete;
};

const draw = async (config: Partial<SelectConfig>) => {
  options = document.createElement("visual-cards-options");
  options.config = { entity: ENTITY, ...config };
  options.hass = hassNow();
  document.body.append(options);
  await options.updateComplete;
};

/** Past the first paint, and the history if it answers at once. */
const settle = async () => {
  await vi.advanceTimersByTimeAsync(40);
  await options.updateComplete;
};

const drawn = async (config: Partial<SelectConfig>) => {
  await draw(config);
  await settle();
};

const find = (selector: string) => {
  const found = options.renderRoot.querySelector(selector);

  return found instanceof HTMLElement ? found : undefined;
};

/** What a person sees, in order. */
const shown = () =>
  find(".waiting")
    ? []
    : [...options.renderRoot.querySelectorAll("[data-option]")].map((button) =>
        button.getAttribute("data-option")
      );

const press = async (selector: string) => {
  await vi.advanceTimersByTimeAsync(1000);
  find(selector)?.dispatchEvent(
    new MouseEvent("click", { bubbles: true, composed: true, detail: 1 })
  );
  await options.updateComplete;
};

const pick = (option: string) => press(`[data-option="${option}"]`);

const whileSeason = (option: string, value: string) => ({
  option,
  visibility: [{ condition: "state", entity: "sensor.season", state: value }],
});

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  callService.mockClear();
  callWS.mockReset().mockResolvedValue(rows(HISTORY));
  list = ["One", "Two", "Three", "Four"];
  state = "Four";
  season = "summer";
});

afterEach(() => {
  vi.advanceTimersByTime(40 + OPTIONS_REST);
  window.dispatchEvent(new PointerEvent("pointerdown"));
  options.remove();
  vi.useRealTimers();
});

describe("an order", () => {
  it.each<[Partial<SelectConfig>, string[]]>([
    [{}, ["Three", "One", "Two", "Four"]],
    [{ sort: "entity" }, ["One", "Two", "Three", "Four"]],
    [{ sort: "name" }, ["Four", "One", "Three", "Two"]],
    [{ sort: "last_used" }, ["Four", "Three", "Two", "One"]],
    [{ sort: "most_used" }, ["Three", "Two", "Four", "One"]],
    [{ selected_first: true }, ["Four", "Three", "One", "Two"]],
  ])("%o", async (config, order) => {
    await drawn({ options: [{ option: "Three" }], ...config });

    expect(shown()).toEqual(order);
    expect(callService).not.toHaveBeenCalled();
  });

  it("puts numbers in number order", async () => {
    list = ["10 %", "9 %", "100 %"];
    await drawn({ sort: "name" });

    expect(shown()).toEqual(["9 %", "10 %", "100 %"]);
  });
});

describe("what counts as used", () => {
  it("isn't coming back from unavailable to the same option", () => {
    const { picks } = usageOf(
      ["One", "Two", "unavailable", "Two", "unknown", "One"].map(
        (value, at) => ({ state: value, at })
      )
    );

    expect([...picks]).toEqual([
      ["Two", 1],
      ["One", 1],
    ]);
  });

  it("includes what the history doesn't have yet", async () => {
    await drawn({ sort: "last_used", expandable: true });
    await vi.advanceTimersByTimeAsync(1000);
    await report("Two");
    await press(".opener");

    expect(shown()).toEqual(["Two", "Four", "Three", "One"]);
  });
});

describe("options on screen stay where they are", () => {
  it("after a pick", async () => {
    await drawn({ sort: "last_used", selected_first: true });
    const before = shown();
    await pick("One");
    await report("One");
    await settle();

    expect(shown()).toEqual(before);
    expect(callService).toHaveBeenCalledOnce();
  });

  it("when a condition flips, until the next opening", async () => {
    await drawn({
      expandable: true,
      collapsed_count: 1,
      options: [whileSeason("One", "winter"), whileSeason("Two", "summer")],
    });
    await press(".opener");
    expect(shown()).toEqual(["Two", "Three", "Four"]);

    season = "winter";
    await report("Three");
    expect(shown()).toEqual(["Two", "Three", "Four"]);

    await press(".closer");
    await press(".opener");
    expect(shown()).toEqual(["One", "Three", "Four"]);
  });

  it("when the list gains and loses some", async () => {
    await drawn({ sort: "name" });
    list = ["A new one", "Three", "Four"];
    await report("Four");

    expect(shown()).toEqual(["Four", "One", "Three", "Two", "A new one"]);
    await pick("One");
    expect(callService).not.toHaveBeenCalled();
  });

  it("while the select is unavailable and has no list", async () => {
    await drawn({ sort: "name", options: [{ option: "Two" }] });
    const before = shown();
    const full = list;
    list = [];
    await report("unavailable");
    expect(shown()).toEqual(before);

    list = full;
    await report("Four");
    expect(shown()).toEqual(before);
  });

  it("unless none of them are left", async () => {
    await drawn({ sort: "name" });
    list = ["B", "A"];
    await report("A");
    expect(shown()).toEqual(["A", "B"]);

    // They came in under the finger, so it has to look first
    find('[data-option="B"]')?.click();
    window.dispatchEvent(new PointerEvent("pointerdown"));
    expect(callService).not.toHaveBeenCalled();
  });
});

describe("the picked option shows", () => {
  it.each<[string, Partial<SelectConfig>]>([
    ["when its condition fails", { options: [whileSeason("Four", "winter")] }],
    ["when it's not listed", { show_unlisted: false }],
  ])("%s", async (_name, config) => {
    await drawn(config);

    expect(shown()).toContain("Four");
  });

  it("also when it's picked elsewhere later", async () => {
    await drawn({ show_unlisted: false, options: [{ option: "One" }] });
    await report("Two");

    expect(shown()).toEqual(["One", "Four", "Two"]);
  });
});

describe("a slow history", () => {
  it("is waited for a second, and used at the next opening", async () => {
    let answer = (_rows: HistoryStates) => {};

    callWS.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      })
    );

    await draw({ sort: "last_used", expandable: true, expanded: true });
    await vi.advanceTimersByTimeAsync(900);
    expect(shown()).toEqual([]);

    await vi.advanceTimersByTimeAsync(200);
    expect(shown()).toEqual(["One", "Two", "Three", "Four"]);

    answer(rows(HISTORY));
    await settle();
    expect(shown()).toEqual(["One", "Two", "Three", "Four"]);

    await press(".closer");
    await press(".opener");
    expect(shown()).toEqual(["Four", "Three", "Two", "One"]);
  });

  it("that fails leaves the custom order", async () => {
    callWS.mockRejectedValue(new Error("No recorder"));
    await drawn({ sort: "most_used", options: [{ option: "Two" }] });

    expect(shown()).toEqual(["Two", "One", "Three", "Four"]);
  });

  it("rests the options that come after it", async () => {
    await drawn({ sort: "last_used" });
    find('[data-option="One"]')?.click();

    expect(callService).not.toHaveBeenCalled();
  });
});
