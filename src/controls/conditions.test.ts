// @vitest-environment happy-dom
import type { HassEntity } from "home-assistant-js-websocket";
import { describe, expect, it } from "vitest";
import type { HomeAssistant } from "../ha/types";
import {
  conditionsHold,
  unknownConditions,
  type Condition,
} from "./conditions";

const entity = (state: string, attributes = {}): HassEntity => ({
  entity_id: "",
  state,
  attributes,
  last_changed: "",
  last_updated: "",
  context: { id: "", user_id: null, parent_id: null },
});

const hass: HomeAssistant = {
  states: {
    "input_select.scene": entity("Film"),
    "sensor.season": entity("summer"),
    "sensor.favourite": entity("summer"),
    "sensor.outside": entity("21.5", { wind: 4 }),
    "sensor.limit": entity("20"),
    "sensor.broken": entity("unavailable"),
    "sensor.blank": entity(" "),
  },
  user: { id: "anna" },
  callService: async () => ({}),
  formatEntityState: ({ state }) => state,
};

const holds = (...conditions: Condition[]) =>
  conditionsHold(hass, conditions, "input_select.scene");

const season = (state: string | string[]): Condition => ({
  condition: "state",
  entity: "sensor.season",
  state,
});

const outside = (limits: Condition): Condition => ({
  condition: "numeric_state",
  entity: "sensor.outside",
  ...limits,
});

const SUMMER = season("summer");
const WINTER = season("winter");
const SUN: Condition = { condition: "sun" };

// What each means is up to Home Assistant: validate-condition.ts in its frontend
describe("a condition holds as on a dashboard", () => {
  it.each<[string, Condition, boolean]>([
    ["state", SUMMER, true],
    ["another state", WINTER, false],
    ["one of the states", season(["spring", "summer"]), true],
    ["the state of an entity", season("sensor.favourite"), true],
    ["no name", { entity: "sensor.season", state: "summer" }, true],
    [
      "not the state",
      { condition: "state", entity: "sensor.season", state_not: "summer" },
      false,
    ],
    [
      "none of the states",
      { condition: "state", entity: "sensor.season", state_not: ["winter"] },
      true,
    ],
    [
      "an entity that isn't there",
      { condition: "state", entity: "sensor.gone", state: "unknown" },
      true,
    ],
    ["the select itself", { condition: "state", state: "Film" }, true],
    ["above", outside({ above: 21 }), true],
    ["above the same", outside({ above: 21.5 }), false],
    ["below the same", outside({ below: 21.5 }), false],
    ["between", outside({ above: 20, below: 22 }), true],
    ["above an entity", outside({ above: "sensor.limit" }), true],
    ["above an attribute", outside({ attribute: "wind", above: 5 }), false],
    ["no number", outside({ entity: "sensor.broken", below: 5 }), false],
    ["blank", outside({ entity: "sensor.blank", below: 5 }), false],
    ["user", { condition: "user", users: ["ben", "anna"] }, true],
    ["another user", { condition: "user", users: ["ben"] }, false],
    ["and", { condition: "and", conditions: [SUMMER, WINTER] }, false],
    ["or", { condition: "or", conditions: [WINTER, SUMMER] }, true],
    ["or, none", { condition: "or", conditions: [WINTER] }, false],
    ["not", { condition: "not", conditions: [WINTER] }, true],
    ["not, one", { condition: "not", conditions: [WINTER, SUMMER] }, false],
  ])("%s", (_name, condition, expected) => {
    expect(holds(condition)).toBe(expected);
    expect(unknownConditions(condition)).toEqual([]);
  });

  it("screen", () => {
    const query = (media_query: string) =>
      holds({ condition: "screen", media_query });

    expect(query("(min-width: 1px)")).toBe(true);
    expect(query("(min-width: 99999px)")).toBe(false);
  });

  it("only when all of them do", () => {
    expect(holds(SUMMER, WINTER)).toBe(false);
    expect(holds()).toBe(true);
  });
});

describe("a condition the card doesn't know", () => {
  it.each<[string, Condition]>([
    ["alone", SUN],
    ["under not", { condition: "not", conditions: [SUN] }],
    ["under or", { condition: "or", conditions: [WINTER, SUN] }],
    ["with a time only automations know", Object.assign({ for: 5 }, WINTER)],
    ["not finished", { condition: "state", entity: "sensor.season" }],
  ])("%s hides nothing and is named", (_name, condition) => {
    expect(holds(condition)).toBe(true);
    expect(unknownConditions(condition)).toHaveLength(1);
  });

  it("leaves the others to decide", () => {
    expect(holds(SUN, WINTER)).toBe(false);
    expect(holds({ condition: "and", conditions: [SUN, WINTER] })).toBe(false);
  });
});
