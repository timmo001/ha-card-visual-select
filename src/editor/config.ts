/**
 * How the editors change a config. Each change leaves everything else as it
 * was written, also what the editors don't know.
 *
 * @module
 */
import type { HassEntity } from "home-assistant-js-websocket";
import type { BlindsCardConfig } from "../cards/blinds-card";
import type { VisualSelectCardConfig } from "../cards/visual-select-card";
import type { OptionConfig } from "../controls/options";
import type { HomeAssistant } from "../ha/types";
import {
  partPosition,
  turnsSlats,
  type PartConfig,
  type PartKind,
} from "../parts";

/** The same object when nothing changes. An empty value removes the key. */
export const withValue = <Config extends object, Key extends keyof Config>(
  config: Config,
  key: Key,
  value: Config[Key] | "" | null | undefined
): Config => {
  if (value === undefined || value === null || value === "") {
    if (!(key in config)) {
      return config;
    }

    const rest = { ...config };
    delete rest[key];

    return rest;
  }

  return JSON.stringify(config[key]) === JSON.stringify(value)
    ? config
    : { ...config, [key]: value };
};

/**
 * Takes over the fields a form changed. A form also hands back the defaults it
 * was shown, and those stay out of the config.
 */
export const withForm = <Config extends object>(
  config: Config,
  fields: (keyof Config)[],
  shown: Partial<Config>,
  changed: Partial<Config>
): Config => {
  let result = config;

  for (const key of fields) {
    if (JSON.stringify(shown[key]) !== JSON.stringify(changed[key])) {
      result = withValue<Config, keyof Config>(result, key, changed[key]);
    }
  }

  return result;
};

export const moved = <Item>(items: Item[], from: number, to: number) => {
  const result = [...items];
  result.splice(to, 0, ...result.splice(from, 1));

  return result;
};

export interface OptionRow {
  config: OptionConfig;
  /** Named in the config, not only an option of the entity. */
  listed: boolean;
  /** Named in the config, but the entity doesn't have it. */
  gone: boolean;
}

/**
 * Every option in the order the card shows them, with the hidden ones and
 * those the entity no longer has. Without `available` nobody knows what's gone.
 */
export const optionRows = (
  configured: OptionConfig[] = [],
  available?: string[]
): OptionRow[] => [
  ...configured.map((config) => ({
    config,
    listed: true,
    gone: available !== undefined && !available.includes(config.option),
  })),
  ...(available ?? [])
    .filter((name) => !configured.some(({ option }) => option === name))
    .map((option) => ({ config: { option }, listed: false, gone: false })),
];

/**
 * The options to save. The card puts those the config doesn't name last, so
 * everything before a changed one has to be named to keep its place.
 */
const saved = (rows: OptionRow[], changed: number): OptionConfig[] => {
  const last = Math.max(
    changed,
    rows.map(({ listed }) => listed).lastIndexOf(true)
  );

  return rows.slice(0, last + 1).map(({ config }) => config);
};

export const withOption = (
  rows: OptionRow[],
  index: number,
  config: OptionConfig
) =>
  saved(
    rows.map((row, at) => (at === index ? { ...row, config } : row)),
    index
  );

export const withOptionMoved = (rows: OptionRow[], from: number, to: number) =>
  saved(moved(rows, from, to), Math.max(from, to));

/** Where a part without a position is drawn: level, or closed across. */
export const restPosition = (part: PartConfig) =>
  part.kind === "tilt" ? 50 : 0;

/** The first slider moved keeps the others where they were shown. */
export const withPosition = (
  picture: OptionConfig["picture"],
  parts: PartConfig[],
  entity: string,
  value: number
): NonNullable<OptionConfig["picture"]> => ({
  ...(picture ??
    Object.fromEntries(parts.map((part) => [part.entity, restPosition(part)]))),
  [entity]: value,
});

/** Where the blinds are now. Only reads. */
export const positionsNow = (
  hass: HomeAssistant,
  parts: PartConfig[]
): Record<string, number> =>
  Object.fromEntries(
    parts.flatMap((part) => {
      const position = partPosition(part, hass.states[part.entity]);

      return position === undefined ? [] : [[part.entity, position]];
    })
  );

/**
 * Turns slats if it can tilt. Some motors that turn slats are plain covers, and
 * then only their name tells.
 */
export const suggestKind = (
  entity: string,
  stateObj: HassEntity | undefined
): PartKind =>
  (stateObj && turnsSlats(stateObj)) || /tilt|slat/i.test(entity)
    ? "tilt"
    : "slide";

/** Covers that are no blind. */
const OTHER_COVERS = ["awning", "damper", "door", "garage", "gate", "window"];

const areaOf = (hass: HomeAssistant, entity: string) => {
  const entry = hass.entities?.[entity];

  return (
    entry?.area_id ??
    (entry?.device_id ? hass.devices?.[entry.device_id]?.area_id : undefined)
  );
};

const inDomains = (domains: string[], entities: string[]) =>
  entities.filter((id) => domains.includes(id.split(".")[0]));

/** The blinds of one room, as a first config. */
export const firstBlinds = (
  hass: HomeAssistant,
  unused: string[]
): Omit<BlindsCardConfig, "type"> => {
  const isBlind = (id: string) =>
    !OTHER_COVERS.includes(hass.states[id]?.attributes.device_class ?? "");

  const all = inDomains(["cover"], Object.keys(hass.states)).filter(isBlind);
  const first = inDomains(["cover"], unused).find(isBlind) ?? all.find(Boolean);

  if (first === undefined) {
    return { parts: [] };
  }

  const area = areaOf(hass, first);

  const parts = all
    .filter((id) => id === first || (area && areaOf(hass, id) === area))
    .map((entity) => ({
      entity,
      kind: suggestKind(entity, hass.states[entity]),
    }));

  return parts.some(({ kind }) => kind === "slide")
    ? { slats: "vertical", parts }
    : { parts };
};

/** A list the person made themselves comes first. */
export const firstSelect = (
  hass: HomeAssistant,
  unused: string[]
): Omit<VisualSelectCardConfig, "type"> => {
  const all = Object.keys(hass.states);

  return {
    entity:
      [
        ...inDomains(["input_select"], unused),
        ...inDomains(["input_select"], all),
        ...inDomains(["select"], unused),
        ...inDomains(["select"], all),
      ].find(Boolean) ?? "",
  };
};
