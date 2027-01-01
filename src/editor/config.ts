/**
 * How the editors change a config. Each change leaves everything else as it
 * was written, also what the editors don't know.
 *
 * @module
 */
import type { HassEntity } from "home-assistant-js-websocket";
import type { BlindsCardConfig } from "../cards/blinds-card";
import {
  hasTitle,
  type BackgroundConfig,
  type TitleConfig,
} from "../cards/title";
import type { VisualSelectCardConfig } from "../cards/visual-select-card";
import {
  defaultLayout,
  expandMode,
  type OptionConfig,
  type SelectConfig,
} from "../controls/options";
import { listOf, type Condition } from "../controls/conditions";
import { HISTORY_DAYS, needsHistory } from "../controls/order";
import {
  asksFirst,
  questionText,
  type Confirmation,
} from "../controls/question";
import type { ActionConfig, HomeAssistant } from "../ha/types";
import {
  partPosition,
  turnsSlats,
  type PartConfig,
  type PartKind,
  type Slats,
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

/** What a select looks like when the config doesn't say. */
export const lookDefaults = (config: SelectConfig, tile = false) =>
  ({
    layout: defaultLayout(config, tile),
    show_label: true,
    show_picture: true,
    picture_size: "medium",
    color_unselected: false,
    expandable: false,
    expand_mode: tile ? "dialog" : "inline",
    close_on_select: true,
    lock_scroll: false,
    expanded: false,
    collapsed_count: 0,
    sort: "custom",
    selected_first: false,
    history_days: HISTORY_DAYS,
    show_unlisted: true,
  }) as const satisfies Partial<SelectConfig>;

/**
 * A changed look to save. What's put back to the default leaves the config, and
 * of the names and the pictures one is always shown: turning off the second
 * turns the first back on. What no longer does anything, and has no field, goes
 * too.
 */
export const withLook = <Config extends SelectConfig>(
  before: Config,
  after: Config,
  tile = false
): Config => {
  const defaults = lookDefaults(after, tile);
  let result = after;

  for (const key of [
    "layout",
    "show_label",
    "show_picture",
    "picture_size",
    "color_unselected",
    "expandable",
    "expand_mode",
    "close_on_select",
    "lock_scroll",
    "expanded",
    "collapsed_count",
    "sort",
    "selected_first",
    "history_days",
    "show_unlisted",
  ] as const) {
    if (after[key] !== before[key] && after[key] === defaults[key]) {
      result = withValue(result, key, undefined);
    }
  }

  const drop = (...keys: (keyof SelectConfig)[]) => {
    for (const key of keys) {
      result = withValue<Config, keyof Config>(result, key, undefined);
    }
  };

  if (before.expandable && !after.expandable) {
    drop(
      "expand_mode",
      "close_on_select",
      "lock_scroll",
      "expanded",
      "collapsed_count"
    );
  } else if (after.expand_mode !== before.expand_mode) {
    drop(expandMode(after, tile) === "dialog" ? "expanded" : "lock_scroll");
  }

  if (needsHistory(before) && !needsHistory(after)) {
    drop("history_days");
  }

  if (result.show_label === false && result.show_picture === false) {
    if (before.show_picture !== false) {
      result = withValue(result, "show_label", undefined);
    } else if (before.show_label !== false) {
      result = withValue(result, "show_picture", undefined);
    }
  }

  if (before.show_picture !== false && result.show_picture === false) {
    drop("color_unselected");
  }

  return result;
};

interface Actions {
  selected_tap_action?: ActionConfig;
  option_hold_action?: ActionConfig;
  option_double_tap_action?: ActionConfig;
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
}

const DEFAULT_ACTIONS = {
  selected_tap_action: "none",
  option_hold_action: "none",
  option_double_tap_action: "none",
  tap_action: "more-info",
  hold_action: "none",
  double_tap_action: "none",
} as const satisfies Record<keyof Actions, string>;

/** What happens anyway doesn't need saying. */
export const withoutDefaultActions = <Config extends Actions>(
  config: Config
): Config => {
  let result = config;

  for (const key of [
    "selected_tap_action",
    "option_hold_action",
    "option_double_tap_action",
    "tap_action",
    "hold_action",
    "double_tap_action",
  ] as const) {
    if (
      JSON.stringify(config[key]) ===
      JSON.stringify({ action: DEFAULT_ACTIONS[key] })
    ) {
      result = withValue<Config, keyof Config>(result, key, undefined);
    }
  }

  return result;
};

/** A confirmation as two fields. */
export interface Asking {
  asks: boolean;
  question?: string;
}

export const askingOf = (confirmation: Confirmation | undefined): Asking => ({
  asks: asksFirst(confirmation),
  question: questionText(confirmation),
});

/** Nothing when it comes to the same as `inherited`, which counts without it. */
export const withAsking = (
  confirmation: Confirmation | undefined,
  { asks, question }: Asking,
  inherited: Confirmation = false
): Confirmation | undefined => {
  const written = asks && (question || true);

  // Written as in a dashboard action, with keys this doesn't know
  const after =
    written && confirmation instanceof Object
      ? withValue(confirmation, "text", question)
      : written;

  return JSON.stringify(after) === JSON.stringify(inherited)
    ? undefined
    : after;
};

/** Options that said the same, or that didn't want to be asked, needn't. */
export const withConfirmation = <Config extends SelectConfig>(
  config: Config,
  confirmation: Confirmation | undefined
): Config => {
  const result = withValue<Config, "confirmation">(
    config,
    "confirmation",
    confirmation
  );

  const same = JSON.stringify(confirmation ?? false);

  return config.options?.some(
    (option) => JSON.stringify(option.confirmation) === same
  )
    ? {
        ...result,
        options: config.options.map((option) =>
          JSON.stringify(option.confirmation) === same
            ? withValue(option, "confirmation", undefined)
            : option
        ),
      }
    : result;
};

export const CARD_DEFAULTS = {
  show_name: true,
  show_icon: false,
  background: "card",
} as const satisfies TitleConfig & BackgroundConfig;

/** As `withLook`, for the title and the background of a card. */
export const withCard = <Config extends TitleConfig & BackgroundConfig>(
  before: Config,
  after: Config
): Config => {
  let result = after;

  const drop = (...keys: (keyof (TitleConfig & BackgroundConfig))[]) => {
    for (const key of keys) {
      result = withValue<Config, keyof Config>(result, key, undefined);
    }
  };

  for (const key of ["show_name", "show_icon", "background"] as const) {
    if (after[key] !== before[key] && after[key] === CARD_DEFAULTS[key]) {
      drop(key);
    }
  }

  if (before.show_icon && !after.show_icon) {
    drop("icon");
  }

  if (hasTitle(before) && !hasTitle(after)) {
    drop("tap_action", "hold_action", "double_tap_action");
  }

  return result;
};

/** The card can't do without its covers, but the editor starts there. */
export type BlindsConfig = Omit<BlindsCardConfig, "parts"> & {
  parts?: PartConfig[];
};

export const BLINDS_DEFAULTS = {
  setting_position: "top",
  stack_side: "left",
  show_name: true,
  show_position: true,
  show_stop: true,
  show_ticks: true,
} as const satisfies Partial<BlindsConfig>;

/** The marks are on a slider that turns slats, and not every look has one. */
export const hasTicks = ({ layout, slats, parts = [] }: BlindsConfig) =>
  ((layout ?? "drawing") !== "drawing" || slats === "vertical") &&
  parts.some(({ kind }) => kind === "tilt");

/** Without the names the Stop buttons always show, whatever `show_stop` says. */
export const withStops = (config: BlindsConfig): BlindsConfig =>
  config.show_name === false
    ? withValue(config, "show_stop", undefined)
    : config;

/** As `withLook`, for what only the blinds card has. */
export const withBlinds = (
  before: BlindsConfig,
  after: BlindsConfig
): BlindsConfig => {
  let result = after;

  for (const key of [
    "setting_position",
    "stack_side",
    "show_name",
    "show_position",
    "show_stop",
    "show_ticks",
  ] as const) {
    if (after[key] !== before[key] && after[key] === BLINDS_DEFAULTS[key]) {
      result = withValue(result, key, undefined);
    }
  }

  if (before.setting && !after.setting) {
    result = withValue(result, "setting_position", undefined);
  }

  if (before.slats === "vertical" && after.slats !== "vertical") {
    result = withValue(result, "stack_side", undefined);
  }

  if (hasTicks(before) && !hasTicks(after)) {
    result = withValue(result, "show_ticks", undefined);
  }

  return withStops(result);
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
 * the last ones are left out when they'd say nothing but the same place. With
 * `onlyListed` it doesn't show those, so to be named says enough.
 */
export const savedOptions = (
  options: OptionConfig[],
  available?: string[],
  onlyListed = false
): OptionConfig[] => {
  if (onlyListed) {
    return options;
  }

  const order = (configured: OptionConfig[]) =>
    JSON.stringify(
      optionRows(configured, available).map(({ config }) => config.option)
    );

  const all = order(options);
  let count = options.length;

  while (
    count > 0 &&
    Object.keys(options[count - 1]).length === 1 &&
    order(options.slice(0, count - 1)) === all
  ) {
    count -= 1;
  }

  return options.slice(0, count);
};

/** The states of one entity: the only conditions that have fields. */
export interface StateFields {
  entity?: string;
  states?: string[];
}

/** Nothing when the fields would leave something out. */
export const stateFields = (
  visibility: OptionConfig["visibility"]
): StateFields | undefined => {
  const [first, ...others] = listOf(visibility);

  if (first === undefined) {
    return {};
  }

  const { condition, entity, state, ...rest } = first;

  return condition === "state" &&
    entity &&
    !others.length &&
    !Object.keys(rest).length
    ? { entity, states: listOf(state) }
    : undefined;
};

/** Another entity has other states. */
export const withStateFields = (
  before: StateFields,
  { entity, states = [] }: StateFields
): Condition[] | undefined => {
  if (!entity) {
    return undefined;
  }

  const kept = entity === before.entity ? states : [];
  const condition = { condition: "state", entity };

  return [
    kept.length
      ? { ...condition, state: kept.length === 1 ? kept[0] : kept }
      : condition,
  ];
};

export const withOptions = <Config extends { options?: OptionConfig[] }>(
  config: Config,
  options: OptionConfig[]
): Config =>
  withValue<Config, "options">(
    config,
    "options",
    options.length ? options : undefined
  );

/** Slats that slide hang from a rail: the first such cover turns them upright. */
export const withFirstSlide = <Config extends { slats?: Slats }>(
  config: Config,
  before: PartConfig[],
  after: PartConfig[]
): Config => {
  const slides = (parts: PartConfig[]) =>
    parts.some(({ kind }) => kind === "slide");

  return !config.slats &&
    after.length > before.length &&
    slides(after) &&
    !slides(before)
    ? { ...config, slats: "vertical" }
    : config;
};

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
