import { describe, expect, it } from "vitest";
import type { BlindsCardConfig } from "../cards/blinds-card";
import type { OptionConfig } from "../controls/options";
import {
  optionRows,
  withForm,
  withOption,
  withOptionMoved,
  withPosition,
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
    expect(withOption(rows, 1, { ...known, label: "Shut" })).toEqual([
      { option: "Gone", hidden: true },
      { option: "Closed", tooltip: "Kept", label: "Shut" },
    ]);
  });

  it("aren't called gone while the entity says nothing", () => {
    expect(optionRows([{ option: "Open" }]).map(({ gone }) => gone)).toEqual([
      false,
    ]);
  });

  it("stay in their places when a later one is changed or moved", () => {
    const rows = optionRows(undefined, AVAILABLE);

    expect(withOption(rows, 1, { option: "Halfway", label: "Half" })).toEqual([
      { option: "Open" },
      { option: "Halfway", label: "Half" },
    ]);
    expect(withOptionMoved(rows, 0, 2)).toEqual([
      { option: "Halfway" },
      { option: "Closed" },
      { option: "Open" },
    ]);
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
