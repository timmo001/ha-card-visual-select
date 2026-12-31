// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HomeAssistant } from "../ha/types";
import "./blinds-card-editor";
import type { BlindsCardEditor } from "./blinds-card-editor";

const entity = (
  entity_id: string,
  state: string,
  attributes: Record<string, number | string[]>
) => ({
  entity_id,
  state,
  attributes,
  last_changed: "",
  last_updated: "",
  context: { id: "", user_id: null, parent_id: null },
});

const callService = vi.fn(async () => ({}));

const hass: HomeAssistant = {
  states: {
    "cover.left": entity("cover.left", "open", {
      current_tilt_position: 20,
      supported_features: 240,
    }),
    "select.blinds": entity("select.blinds", "Open", {
      options: ["Open", "Closed"],
    }),
  },
  callService,
  formatEntityState: (stateObj, state) => state ?? stateObj.state,
};

// With keys the editor doesn't know, a hidden option and one that's gone
const written = {
  type: "custom:blinds-card",
  visibility: [{ condition: "screen", media_query: "(min-width: 0px)" }],
  parts: [
    { entity: "cover.left", name: "Left", kind: "tilt" as const, note: "Kept" },
  ],
  setting: {
    entity: "select.blinds",
    options: [
      { option: "Closed", picture: { "cover.left": 0, "cover.old": 5 } },
      { option: "Moving", hidden: true },
    ],
  },
};

const saved = vi.fn();
let editor: BlindsCardEditor;

const deep = (root: ParentNode): Element[] =>
  [...root.querySelectorAll("*")].flatMap((element) => [
    element,
    ...(element.shadowRoot ? deep(element.shadowRoot) : []),
  ]);

const button = (label: string, at = 0) => {
  const found = deep(editor.renderRoot).filter(
    (element) =>
      element.localName === "ha-button" && element.textContent.trim() === label
  )[at];

  if (!(found instanceof HTMLElement)) {
    throw new Error(`${label} isn't shown`);
  }

  return found;
};

beforeEach(async () => {
  editor = document.createElement("blinds-card-editor");
  editor.addEventListener("config-changed", (ev) => {
    saved(ev instanceof CustomEvent ? ev.detail.config : undefined);
  });
  editor.setConfig(written);
  editor.hass = hass;
  document.body.append(editor);
  await vi.waitFor(() => row("Closed"));
});

const row = (key: string) => {
  const found = deep(editor.renderRoot).find(
    (element) =>
      element instanceof HTMLElement &&
      element.dataset.key?.startsWith(key) === true
  );

  if (!found) {
    throw new Error(`${key} isn't shown`);
  }

  return found;
};

const open = async (key: string) => {
  row(key)
    .querySelector("ha-expansion-panel")
    ?.dispatchEvent(
      new CustomEvent("expanded-will-change", { detail: { expanded: true } })
    );
  await vi.waitFor(() => button("Use where the blinds are now"));
};

afterEach(() => {
  editor.remove();
  saved.mockClear();
});

it("changes nothing by being opened", () => {
  expect(saved).not.toHaveBeenCalled();
});

it("has no form in a row that's dragged: a finger drags a copy", async () => {
  const forms = () => row("Closed").querySelectorAll("ha-form").length;

  expect(forms()).toBe(0);
  await open("Closed");
  expect(forms()).toBeGreaterThan(0);

  row("Closed")
    .querySelector(".handle")
    ?.dispatchEvent(new PointerEvent("pointermove", { buttons: 1 }));
  await Promise.resolve();
  expect(forms()).toBe(0);
});

it("only reads where the blinds are, and changes only that picture", async () => {
  await open("Closed");
  button("Use where the blinds are now").click();

  expect(callService).not.toHaveBeenCalled();
  expect(saved.mock.calls).toEqual([
    [
      {
        ...written,
        setting: {
          ...written.setting,
          options: [
            { option: "Closed", picture: { "cover.left": 20, "cover.old": 5 } },
            written.setting.options[1],
          ],
        },
      },
    ],
  ]);
});

it("changes only the setting's look, and gives the config back", async () => {
  const pick = (label: string) => {
    const box = [...editor.renderRoot.querySelectorAll("label")].find(
      ({ textContent }) => textContent.trim() === label
    );

    box?.querySelector("input")?.dispatchEvent(new Event("change"));

    return editor.updateComplete;
  };

  await pick("Row");
  await pick("Grid");

  expect(callService).not.toHaveBeenCalled();
  expect(saved.mock.calls).toEqual([
    [{ ...written, setting: { ...written.setting, layout: "row" } }],
    [written],
  ]);
});
