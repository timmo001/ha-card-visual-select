import { describe, expect, it } from "vitest";
import type { BlindsCardConfig } from "../cards/blinds-card";
import type { BackgroundConfig, TitleConfig } from "../cards/title";
import type { OptionConfig, SelectConfig } from "../controls/options";
import {
  moved,
  optionRows,
  savedOptions,
  stateFields,
  withFirstSlide,
  withForm,
  withAsking,
  withBlinds,
  withCard,
  withConfirmation,
  withLook,
  withPosition,
  withStateFields,
  type BlindsConfig,
} from "./config";

const AVAILABLE = ["Open", "Halfway", "Closed"];

describe("the options of a config", () => {
  it("keep one the entity no longer has, and what isn't known", () => {
    const known = { option: "Closed", tooltip: "Kept" };

    const configured: OptionConfig[] = [
      { option: "Gone", hidden: true },
      known,
    ];

    const rows = optionRows(configured, AVAILABLE);

    expect(rows.map(({ config, gone }) => [config.option, gone])).toEqual([
      ["Gone", true],
      ["Closed", false],
      ["Open", false],
      ["Halfway", false],
    ]);
    expect(
      savedOptions(
        rows.map(({ config }) => config),
        AVAILABLE
      )
    ).toEqual(configured);
  });

  it("aren't called gone while the entity says nothing", () => {
    expect(optionRows([{ option: "Open" }]).map(({ gone }) => gone)).toEqual([
      false,
    ]);
  });

  it("stay in their places when a later one is changed or moved", () => {
    const all = AVAILABLE.map((option) => ({ option }));
    const [open, halfway, closed] = all;

    expect(
      savedOptions([open, { ...halfway, label: "Half" }, closed], AVAILABLE)
    ).toEqual([open, { ...halfway, label: "Half" }]);
    expect(savedOptions(moved(all, 0, 2), AVAILABLE)).toEqual([
      halfway,
      closed,
    ]);
    expect(savedOptions(moved(all, 2, 0), AVAILABLE)).toEqual([closed]);
  });

  it("go back to what they were when a change is taken back", () => {
    const all = AVAILABLE.map((option) => ({ option }));

    expect(savedOptions(all, AVAILABLE)).toEqual([]);
  });

  it("aren't dropped while the entity says nothing", () => {
    expect(savedOptions([{ option: "Open" }])).toEqual([{ option: "Open" }]);
  });

  it("stay named when only those show", () => {
    const all = AVAILABLE.map((option) => ({ option }));

    expect(savedOptions(all, AVAILABLE, true)).toEqual(all);
  });
});

describe("a form's change", () => {
  const part = { entity: "cover.left", name: "Left", kind: "tilt", extra: 1 };

  it("leaves out the defaults it was shown", () => {
    const config: Omit<BlindsCardConfig, "parts"> = {
      type: "custom:blinds-card",
    };

    const shown = { layout: "drawing", slats: "horizontal" } as const;

    expect(withForm(config, ["layout", "slats"], shown, { ...shown })).toBe(
      config
    );
    expect(
      withForm(config, ["layout", "slats"], shown, {
        ...shown,
        slats: "vertical",
      })
    ).toEqual({ type: "custom:blinds-card", slats: "vertical" });
  });

  it("removes a cleared field and nothing else", () => {
    const shown = { entity: "cover.left", name: "Left" };

    expect(
      withForm(part, ["entity", "name"], shown, { ...shown, name: "" })
    ).toEqual({ entity: "cover.left", kind: "tilt", extra: 1 });
  });
});

it("draws the other covers where they were shown, once there's a picture", () => {
  const parts = [
    { entity: "cover.curtain", kind: "slide" as const },
    { entity: "cover.tilt", kind: "tilt" as const },
  ];

  const first = withPosition(undefined, parts, "cover.curtain", 80);

  expect(first).toEqual({ "cover.curtain": 80, "cover.tilt": 50 });
  expect(withPosition({ "cover.old": 5 }, parts, "cover.curtain", 80)).toEqual({
    "cover.old": 5,
    "cover.curtain": 80,
  });
});

it("turns the slats upright for the first cover that slides, once", () => {
  const curtain = { entity: "cover.curtain", kind: "slide" as const };
  const tilt = { entity: "cover.tilt", kind: "tilt" as const };

  expect(withFirstSlide({}, [tilt], [tilt, curtain])).toEqual({
    slats: "vertical",
  });
  expect(withFirstSlide({}, [], [tilt])).toEqual({});
  expect(withFirstSlide({}, [curtain], [curtain, curtain])).toEqual({});
  expect(withFirstSlide({ slats: "horizontal" }, [], [curtain])).toEqual({
    slats: "horizontal",
  });
});

describe("the look of a select", () => {
  const written: SelectConfig & { note: string } = {
    entity: "select.scene",
    note: "Kept",
    color: "red",
  };

  it("saves what differs from the default, and gives the config back", () => {
    const row = withLook(written, { ...written, layout: "row" });

    expect(row).toEqual({ ...written, layout: "row" });
    expect(JSON.stringify(withLook(row, { ...row, layout: "grid" }))).toBe(
      JSON.stringify(written)
    );
  });

  it("keeps a default written by hand when something else changes", () => {
    const before = { ...written, layout: "grid" as const, show_label: true };

    expect(withLook(before, { ...before, picture_size: "large" })).toEqual({
      ...before,
      picture_size: "large",
    });
  });

  it("turns the names back on with the pictures off, and the other way", () => {
    const pictures = { ...written, show_label: false };
    const names = { ...written, show_picture: false };

    expect(withLook(pictures, { ...pictures, show_picture: false })).toEqual(
      names
    );
    expect(withLook(names, { ...names, show_label: false })).toEqual(pictures);
  });

  it("leaves both off as written by hand", () => {
    const before = { ...written, show_label: false, show_picture: false };

    expect(withLook(before, { ...before, color: "blue" })).toEqual({
      ...before,
      color: "blue",
    });
  });
});

it("saves how a select opens, and gives the config back", () => {
  const written = { entity: "select.scene", options: [{ option: "Film" }] };

  const steps = [
    { expandable: true },
    { expand_mode: "dialog" },
    { close_on_select: false },
    { collapsed_count: 3 },
    { collapsed_count: undefined },
    { close_on_select: true },
    { lock_scroll: true },
    { expand_mode: "inline" },
    { expandable: false },
  ] as const;

  let config: SelectConfig = written;

  for (const step of steps) {
    config = withLook(config, { ...config, ...step });
  }

  expect(JSON.stringify(config)).toBe(JSON.stringify(written));
});

it("drops what no longer does anything", () => {
  const written: SelectConfig = {
    entity: "select.scene",
    expandable: true,
    expand_mode: "inline",
    close_on_select: false,
    expanded: true,
    collapsed_count: 3,
  };

  expect(withLook(written, { ...written, expand_mode: "dialog" })).toEqual({
    entity: "select.scene",
    expandable: true,
    expand_mode: "dialog",
    close_on_select: false,
    collapsed_count: 3,
  });
  expect(withLook(written, { ...written, expandable: false })).toEqual({
    entity: "select.scene",
  });
});

it("has other defaults in a tile", () => {
  const written: SelectConfig = { entity: "select.scene" };

  expect(withLook(written, { ...written, layout: "chips" }, true)).toEqual(
    written
  );
  expect(withLook(written, { ...written, layout: "grid" }, true)).toEqual({
    ...written,
    layout: "grid",
  });
  expect(
    withLook(written, { ...written, expand_mode: "inline" }, true)
  ).toEqual({ ...written, expand_mode: "inline" });
});

it("drops the days of history with the order that reads them", () => {
  const written: SelectConfig = {
    entity: "select.scene",
    sort: "last_used",
    history_days: 5,
  };

  expect(withLook(written, { ...written, sort: "most_used" })).toEqual({
    ...written,
    sort: "most_used",
  });
  expect(withLook(written, { ...written, sort: "custom" })).toEqual({
    entity: "select.scene",
  });
});

it("drops the icon and the actions of a title that's gone", () => {
  const written: TitleConfig & BackgroundConfig = {
    show_name: false,
    show_icon: true,
    icon: "mdi:sofa",
    hold_action: { action: "toggle" },
    background: "none",
  };

  expect(withCard(written, { ...written, show_icon: false })).toEqual({
    show_name: false,
    background: "none",
  });
  expect(
    withCard(written, { ...written, show_name: true, background: "card" })
  ).toEqual({
    show_icon: true,
    icon: "mdi:sofa",
    hold_action: { action: "toggle" },
  });
});

it("drops what the blinds card no longer shows, and what it does anyway", () => {
  const written: BlindsConfig = {
    type: "custom:blinds-card",
    slats: "vertical",
    stack_side: "right",
    parts: [{ entity: "cover.slats", kind: "tilt" }],
    setting: { entity: "select.scene" },
    setting_position: "bottom",
    show_stop: false,
    show_ticks: false,
  };

  const { stack_side, show_ticks, ...across } = {
    ...written,
    slats: "horizontal" as const,
  };

  expect(withBlinds(written, { ...across, stack_side, show_ticks })).toEqual(
    across
  );

  const { setting, setting_position, show_stop, ...bare } = written;

  expect(withBlinds(written, { ...bare, setting_position, show_stop })).toEqual(
    { ...bare, show_stop }
  );
  expect(
    withBlinds(written, {
      ...written,
      setting_position: "top",
      show_stop: true,
    })
  ).toEqual({ ...bare, setting });
});

it("drops show_stop while the names are hidden, as the buttons stay", () => {
  const written: BlindsConfig = {
    type: "custom:blinds-card",
    show_stop: false,
  };

  const unnamed = { type: written.type, show_name: false };

  expect(withBlinds(written, { ...written, show_name: false })).toEqual(
    unnamed
  );

  expect(withBlinds(unnamed, { ...unnamed, show_stop: false })).toEqual(
    unnamed
  );
});

describe("asking before a pick", () => {
  it("saves only what differs from the select", () => {
    expect(withAsking(undefined, { asks: true })).toBe(true);
    expect(withAsking(true, { asks: true, question: "Sure?" })).toBe("Sure?");
    expect(withAsking("Sure?", { asks: false })).toBeUndefined();
    expect(withAsking(undefined, { asks: false }, true)).toBe(false);
    expect(withAsking(false, { asks: true }, true)).toBeUndefined();
  });

  it("leaves nothing on the options that no longer does anything", () => {
    const written: SelectConfig = {
      entity: "select.scene",
      confirmation: true,
      options: [
        { option: "One", confirmation: false },
        { option: "Two", confirmation: "Sure?" },
      ],
    };

    expect(withConfirmation(written, undefined)).toEqual({
      entity: "select.scene",
      options: [{ option: "One" }, { option: "Two", confirmation: "Sure?" }],
    });
  });
});

describe("the fields for a condition", () => {
  const SUMMER = {
    condition: "state",
    entity: "sensor.season",
    state: "summer",
  };

  it("write what a dashboard reads", () => {
    const fields = { entity: "sensor.season", states: ["summer"] };

    expect(stateFields([SUMMER])).toEqual(fields);
    expect(withStateFields(fields, fields)).toEqual([SUMMER]);
    expect(
      withStateFields(fields, { ...fields, states: ["spring", "summer"] })
    ).toEqual([{ ...SUMMER, state: ["spring", "summer"] }]);
    expect(withStateFields(fields, { entity: "sun.sun" })).toEqual([
      { condition: "state", entity: "sun.sun" },
    ]);
    expect(withStateFields(fields, {})).toBeUndefined();
  });

  it.each([
    ["more than one", [SUMMER, SUMMER]],
    ["an attribute", [{ ...SUMMER, attribute: "next" }]],
    ["not a state", [{ ...SUMMER, state_not: "winter" }]],
    ["another kind", [{ condition: "user", users: [] }]],
  ])("give way to YAML for %s, which they'd drop", (_name, visibility) => {
    expect(stateFields(visibility)).toBeUndefined();
  });
});
