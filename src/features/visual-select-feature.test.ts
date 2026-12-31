// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VisualSelectFeatureEditor } from "../editor/visual-select-feature-editor";
import type { HomeAssistant } from "../ha/types";
import { isSupported, type VisualSelectFeature } from "./visual-select-feature";

const ENTITY = "input_select.scene";

const callService = vi.fn(async () => ({}));

const hass: HomeAssistant = {
  states: {
    [ENTITY]: {
      entity_id: ENTITY,
      state: "Film",
      attributes: { options: ["Film", "Dinner"], friendly_name: "Scene" },
      last_changed: "",
      last_updated: "",
      context: { id: "", user_id: null, parent_id: null },
    },
  },
  callService,
  formatEntityState: (stateObj, state) => state ?? stateObj.state,
};

const context = { entity_id: ENTITY };
const TYPE = "custom:visual-select-feature";

it("is offered only for a select", () => {
  expect(isSupported(hass, context)).toBe(true);
  expect(isSupported(hass, { entity_id: "select.scene" })).toBe(true);
  expect(isSupported(hass, { entity_id: "cover.left" })).toBe(false);
  expect(isSupported(hass, {})).toBe(false);
});

const added: Element[] = [];

const add = <Added extends HTMLElement>(element: Added, to: ParentNode) => {
  to.append(element);
  added.push(element);

  return element;
};

afterEach(() => {
  added.splice(0).forEach((element) => {
    element.remove();
  });
  callService.mockClear();
});

const showIn = async (parent: ParentNode): Promise<VisualSelectFeature> => {
  const feature = document.createElement("visual-select-feature");
  feature.setConfig({ type: TYPE });
  feature.hass = hass;
  feature.context = context;
  add(feature, parent);
  await feature.updateComplete;

  const options = feature.renderRoot.querySelector("visual-cards-options");
  await options?.updateComplete;

  options?.renderRoot
    .querySelectorAll('[data-option="Dinner"]')
    .forEach((option) => {
      option.dispatchEvent(
        new MouseEvent("click", { bubbles: true, composed: true })
      );
    });

  return feature;
};

it("picks for the tile's entity", async () => {
  await showIn(document.body);

  expect(callService).toHaveBeenCalledTimes(1);
  expect(callService).toHaveBeenCalledWith(
    "input_select",
    "select_option",
    { option: "Dinner" },
    { entity_id: ENTITY }
  );
});

it("sends nothing from a preview", async () => {
  const card = document.createElement("hui-card");
  Object.assign(card, { preview: true });
  await showIn(add(card, document.body));

  expect(callService).not.toHaveBeenCalled();
});

describe("its editor", () => {
  const saved = vi.fn();
  let editor: VisualSelectFeatureEditor;

  const pick = async (label: string) => {
    const box = [...editor.renderRoot.querySelectorAll("label")].find(
      ({ textContent }) => textContent.trim() === label
    );

    box?.querySelector("input")?.dispatchEvent(new Event("change"));
    await editor.updateComplete;
  };

  beforeEach(async () => {
    saved.mockClear();
    editor = document.createElement("visual-select-feature-editor");
    editor.addEventListener("config-changed", (ev) => {
      saved(ev instanceof CustomEvent ? ev.detail.config : undefined);
    });
    editor.setConfig({ type: TYPE });
    editor.hass = hass;
    editor.context = context;
    add(editor, document.body);
    await editor.updateComplete;
  });

  it("knows the tile's entity and never saves it", async () => {
    expect(
      editor.renderRoot.querySelector("visual-cards-options-editor")?.entity
    ).toBe(ENTITY);
    expect(saved).not.toHaveBeenCalled();

    await pick("Grid");
    await pick("Chips");

    expect(saved.mock.calls).toEqual([
      [{ type: TYPE, layout: "grid" }],
      [{ type: TYPE }],
    ]);
  });

  it("keeps an entity of its own", async () => {
    editor.setConfig({ type: TYPE, entity: ENTITY });
    await editor.updateComplete;
    await pick("List");

    expect(saved.mock.calls).toEqual([
      [{ type: TYPE, entity: ENTITY, layout: "list" }],
    ]);
  });

  it("says once when the tile has to grow", async () => {
    const notes = () =>
      editor.renderRoot.textContent.split("height to automatic").length - 1;

    expect(notes()).toBe(0);
    await pick("Grid");
    expect(notes()).toBe(1);
  });
});
