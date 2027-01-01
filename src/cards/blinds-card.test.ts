// @vitest-environment happy-dom
import type { HassEntity } from "home-assistant-js-websocket";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./blinds-card";
import type { BlindsCard } from "./blinds-card";
import "./visual-select-card";
import type { VisualSelectCard } from "./visual-select-card";
import { OPTIONS_REST } from "../controls/rest";

const COVER = "cover.left";
const SELECT = "input_select.blinds";

const callService = vi.fn(async () => ({}));

const entity = (
  entity_id: string,
  state: string,
  attributes: HassEntity["attributes"]
): HassEntity => ({
  entity_id,
  state,
  attributes,
  last_changed: "",
  last_updated: "",
  context: { id: "", user_id: null, parent_id: null },
});

let card: BlindsCard | VisualSelectCard | undefined;

const show = async (
  created: BlindsCard | VisualSelectCard,
  preview: boolean,
  parent: Node = document.body,
  cover = entity(COVER, "opening", {
    current_tilt_position: 20,
    supported_features: 240,
  })
) => {
  card = created;
  card.preview = preview;
  card.hass = {
    states: {
      [COVER]: cover,
      [SELECT]: entity(SELECT, "One", { options: ["One", "Two"] }),
    },
    callService,
    formatEntityState: (stateObj, state) => state ?? stateObj.state,
  };
  parent.appendChild(card);
  await card.updateComplete;
  // The options draw after the card does
  await Promise.resolve();
};

const inside = (root: ParentNode, selector: string) => {
  const found = root.querySelector(selector);

  if (!(found instanceof HTMLElement)) {
    throw new Error(`${selector} isn't shown`);
  }

  return found;
};

const pickTwo = (shown: BlindsCard | VisualSelectCard) => {
  const { shadowRoot } = inside(shown.renderRoot, "visual-cards-options");

  if (shadowRoot) {
    inside(shadowRoot, '[data-option="Two"]').click();
  }
};

beforeEach(() => {
  vi.useFakeTimers();
  callService.mockClear();
});

afterEach(() => {
  // The first press after the time in which none counts ends the watch
  vi.advanceTimersByTime(40 + OPTIONS_REST);
  window.dispatchEvent(new PointerEvent("pointerdown"));
  card?.remove();
  vi.useRealTimers();
});

/** The picker shows a card without telling it that it's a preview. */
const picker = () => {
  const element = document.createElement("hui-card-picker");
  document.body.append(element);

  return element.attachShadow({ mode: "open" });
};

const page = () => document.body;

describe.each([
  { where: "on a dashboard", preview: false, parent: page, calls: 1 },
  { where: "in the editor's preview", preview: true, parent: page, calls: 0 },
  { where: "in the card picker", preview: false, parent: picker, calls: 0 },
])("$where", ({ preview, parent, calls }) => {
  const showBlinds = async () => {
    const created = document.createElement("blinds-card");
    created.setConfig({
      type: "custom:blinds-card",
      parts: [{ entity: COVER, kind: "tilt" }],
      setting: { entity: SELECT },
    });
    await show(created, preview, parent());

    return created;
  };

  it(`sends ${calls} for a drag`, async () => {
    const shown = await showBlinds();
    inside(shown.renderRoot, "visual-cards-slider").dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: 60 } })
    );

    expect(callService).toHaveBeenCalledTimes(calls);
  });

  it(`sends ${calls} for a stop`, async () => {
    const shown = await showBlinds();
    inside(shown.renderRoot, ".stop").click();

    expect(callService).toHaveBeenCalledTimes(calls);
  });

  it(`sends ${calls} for a pick`, async () => {
    pickTwo(await showBlinds());

    expect(callService).toHaveBeenCalledTimes(calls);
  });

  it(`sends ${calls} for a pick on the select's own card`, async () => {
    const created = document.createElement("visual-select-card");
    created.setConfig({ type: "custom:visual-select-card", entity: SELECT });
    await show(created, preview, parent());
    pickTwo(created);

    expect(callService).toHaveBeenCalledTimes(calls);
  });
});

describe("a part", () => {
  const RIGHT = "cover.right";

  const showTwo = async (preview = false) => {
    const created = document.createElement("blinds-card");
    created.setConfig({
      type: "custom:blinds-card",
      parts: [
        { entity: COVER, kind: "tilt" },
        { entity: RIGHT, kind: "tilt" },
      ],
    });
    await show(created, preview);

    return created;
  };

  it("takes no input in the preview", async () => {
    const shown = await showTwo(true);

    expect(inside(shown.renderRoot, "ha-card").hasAttribute("inert")).toBe(
      true
    );
  });

  it("is the only one its stop button stops", async () => {
    const shown = await showTwo();
    inside(shown.renderRoot, ".stop").click();

    expect(callService.mock.calls).toEqual([
      ["cover", "stop_cover_tilt", {}, { entity_id: COVER }],
    ]);
  });

  it("can be stopped where nothing leads to the cover's own page", async () => {
    const created = document.createElement("blinds-card");
    created.setConfig({
      type: "custom:blinds-card",
      show_name: false,
      show_stop: false,
      parts: [{ entity: COVER, name: "Left", kind: "tilt" }],
    });
    await show(created, false);

    expect(created.renderRoot.querySelector(".name")).toBeNull();
    inside(created.renderRoot, '[aria-label="Stop Left"]').click();

    expect(callService.mock.calls).toEqual([
      ["cover", "stop_cover_tilt", {}, { entity_id: COVER }],
    ]);
  });

  it("isn't sent where it is, or twice to one place", async () => {
    const shown = await showTwo();
    const slider = inside(shown.renderRoot, "visual-cards-slider");

    for (const value of [20, 60, 60]) {
      slider.dispatchEvent(
        new CustomEvent("value-changed", { detail: { value } })
      );
    }

    expect(callService).toHaveBeenCalledTimes(1);
  });
});

it.each([
  { where: "beside a slider", current_tilt_position: 20 },
  { where: "between open and close", current_tilt_position: undefined },
])(
  "stops just after a pick, when no other press counts: $where",
  async ({ current_tilt_position }) => {
    const created = document.createElement("blinds-card");
    created.setConfig({
      type: "custom:blinds-card",
      parts: [{ entity: COVER, name: "Left", kind: "tilt" }],
      setting: { entity: SELECT, expandable: true, expanded: true },
    });
    await show(
      created,
      false,
      document.body,
      entity(COVER, "opening", {
        current_tilt_position,
        supported_features: 240,
      })
    );
    pickTwo(created);
    await vi.advanceTimersByTimeAsync(80);

    const elsewhere = vi.fn();
    document.body.addEventListener("click", elsewhere, { once: true });
    document.body.click();
    expect(elsewhere).not.toHaveBeenCalled();

    inside(created.renderRoot, '[aria-label="Stop Left"]').click();
    expect(callService).toHaveBeenCalledTimes(2);
    expect(callService).toHaveBeenLastCalledWith(
      "cover",
      "stop_cover_tilt",
      {},
      { entity_id: COVER }
    );
  }
);

describe.each([
  { fitted: "as usual", invert: undefined, at: 30, sent: 80, open: "open" },
  {
    fitted: "the other way round",
    invert: true,
    at: 70,
    sent: 20,
    open: "close",
  },
])("a motor fitted $fitted, that says 30", ({ invert, at, sent, open }) => {
  const showOne = async (
    kind: "tilt" | "slide",
    attributes: HassEntity["attributes"],
    state = "open"
  ) => {
    const created = document.createElement("blinds-card");
    created.setConfig({
      type: "custom:blinds-card",
      slats: kind === "slide" ? "vertical" : "horizontal",
      parts: [{ entity: COVER, name: "Left", kind, invert }],
    });
    await show(created, false, document.body, entity(COVER, state, attributes));

    return created.renderRoot;
  };

  it.each([
    {
      kind: "tilt" as const,
      where: { current_tilt_position: 30, supported_features: 240 },
      expected: ["set_cover_tilt_position", { tilt_position: sent }],
    },
    {
      kind: "slide" as const,
      where: { current_position: 30, supported_features: 15 },
      expected: ["set_cover_position", { position: sent }],
    },
  ])(
    "is drawn, named and sent where the blind is: $kind",
    async ({ kind, where, expected }) => {
      const root = await showOne(kind, where);
      const slider = inside(root, "visual-cards-slider");

      expect(inside(root, "visual-cards-window")).toMatchObject({ [kind]: at });
      expect(slider).toMatchObject({ value: at });
      expect(inside(root, ".stop").textContent).toContain(`${at}%`);

      // Where it is already, and then where it's dragged to
      for (const value of [at, 80]) {
        slider.dispatchEvent(
          new CustomEvent("value-changed", { detail: { value } })
        );
      }

      expect(callService.mock.calls).toEqual([
        ["cover", ...expected, { entity_id: COVER }],
      ]);
      await card?.updateComplete;
      expect(inside(root, ".stop").textContent).toContain("80%");
    }
  );

  it("opens, stops and closes the blind, and says which it is", async () => {
    const root = await showOne("slide", { supported_features: 11 });

    for (const action of ["Open", "Stop", "Close"]) {
      inside(root, `[aria-label="${action} Left"]`).click();
    }

    expect(callService.mock.calls).toEqual(
      [open, "stop", open === "open" ? "close" : "open"].map((action) => [
        "cover",
        `${action}_cover`,
        {},
        { entity_id: COVER },
      ])
    );
    expect(inside(root, ".value").textContent).toBe(invert ? "closed" : "open");
  });

  it("only offers what the motor can do", async () => {
    const root = await showOne("slide", { supported_features: 1 });

    expect(
      [...root.querySelectorAll(".actions button")].map((button) =>
        button.getAttribute("aria-label")
      )
    ).toEqual([invert ? "Close Left" : "Open Left"]);
  });
});

it("says how far up the cover is, not its slats, where it does both", async () => {
  const created = document.createElement("blinds-card");
  created.setConfig({
    type: "custom:blinds-card",
    layout: "compact",
    parts: [{ entity: COVER, kind: "tilt", invert: true }],
  });
  await show(
    created,
    false,
    document.body,
    entity(COVER, "open", { supported_features: 255 })
  );

  expect(inside(created.renderRoot, ".value").textContent).toBe("open");
});

describe("a cover with no position", () => {
  it.each([
    { features: 240, expected: ["Open", "Stop", "Close"], tilt: "_tilt" },
    { features: 3, expected: ["Open", "Close"], tilt: "" },
  ])(
    "has the buttons it supports, not a slider: $features",
    async ({ features, expected, tilt }) => {
      const created = document.createElement("blinds-card");
      created.setConfig({
        type: "custom:blinds-card",
        parts: [{ entity: COVER, name: "Left", kind: "tilt" }],
      });
      await show(
        created,
        false,
        document.body,
        entity(COVER, "open", { supported_features: features })
      );

      const root = created.renderRoot;

      expect(root.querySelector("visual-cards-slider")).toBeNull();
      expect(
        [...root.querySelectorAll(".actions button")].map((button) =>
          button.getAttribute("aria-label")
        )
      ).toEqual(expected.map((action) => `${action} Left`));

      inside(root, '[aria-label="Open Left"]').click();

      expect(callService).toHaveBeenCalledTimes(1);
      expect(callService).toHaveBeenCalledWith(
        "cover",
        `open_cover${tilt}`,
        {},
        { entity_id: COVER }
      );
    }
  );
});
