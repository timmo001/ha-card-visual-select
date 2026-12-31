/**
 * Whether the conditions of an option hold. They're written and mean the same
 * as the ones that show or hide a card on a dashboard, but Home Assistant's own
 * checker isn't open to custom cards.
 *
 * @module
 */
import type { HomeAssistant } from "../ha/types";

type OneOrMore<Item> = Item | Item[];

/** As written, so any of it can be missing or wrong. */
export interface Condition {
  condition?: string;
  entity?: string;
  /** How automations write it, which newer dashboards take too. */
  entity_id?: string;
  attribute?: string;
  state?: OneOrMore<string>;
  state_not?: OneOrMore<string>;
  above?: string | number;
  below?: string | number;
  media_query?: string;
  users?: string[];
  conditions?: OneOrMore<Condition>;
}

const UNKNOWN = "unknown";

export const listOf = <Item>(value: OneOrMore<Item> | null | undefined) =>
  value === undefined || value === null
    ? []
    : Array.isArray(value)
      ? value
      : [value];

const isGroup = ({ condition }: Condition) =>
  condition === "and" || condition === "or" || condition === "not";

/** Only automations know these, and they'd change what the condition says. */
const OF_AUTOMATIONS = ["for", "match", "enabled"];

/** Whether the card can tell if it holds, groups aside. */
const isKnown = (condition: Condition) => {
  if (
    !(condition instanceof Object) ||
    OF_AUTOMATIONS.some((key) => key in condition) ||
    Array.isArray(condition.entity_id)
  ) {
    return false;
  }

  switch (condition.condition) {
    // The oldest way to write one has no name
    case undefined:
    case "state":
      return listOf(condition.state ?? condition.state_not).length > 0;
    case "numeric_state":
    case "screen":
    case "user":
      return true;
    default:
      return false;
  }
};

/** What the card can't check, in the words of the config. */
export const unknownConditions = (
  conditions: OneOrMore<Condition> | undefined
): string[] => [
  ...new Set(
    listOf(conditions).flatMap((condition) =>
      condition && isGroup(condition)
        ? unknownConditions(condition.conditions)
        : isKnown(condition)
          ? []
          : [condition?.condition ?? "state"]
    )
  ),
];

/** An entity can stand in for a value, and then its state counts. */
const stateOf = (hass: HomeAssistant, value: string | number | undefined) =>
  hass.states[String(value)]?.state;

const readingOf = (hass: HomeAssistant, condition: Condition, own: string) => {
  const stateObj = hass.states[condition.entity_id || condition.entity || own];

  return condition.attribute
    ? stateObj?.attributes[condition.attribute]
    : stateObj?.state;
};

const checkState = (hass: HomeAssistant, condition: Condition, own: string) => {
  const { state, state_not } = condition;
  const reading = String(readingOf(hass, condition, own) ?? UNKNOWN);

  const listed = listOf(state ?? state_not).some(
    (value) => value === reading || stateOf(hass, value) === reading
  );

  return state === undefined || state === null ? !listed : listed;
};

const checkNumber = (
  hass: HomeAssistant,
  condition: Condition,
  own: string
) => {
  const reading = readingOf(hass, condition, own);

  // Number() makes 0 of these
  if (reading === undefined || reading === null || !String(reading).trim()) {
    return false;
  }

  const number = Number(reading);

  const limit = (value: string | number | undefined) =>
    value === undefined || value === null
      ? NaN
      : Number(stateOf(hass, value) ?? value);

  // Without a limit, or with one that's no number, there's nothing to pass
  return (
    !Number.isNaN(number) &&
    !(number <= limit(condition.above)) &&
    !(number >= limit(condition.below))
  );
};

/** Nothing when that depends on a condition the card doesn't know. */
const check = (
  hass: HomeAssistant,
  condition: Condition,
  own: string
): boolean | undefined => {
  if (condition && isGroup(condition)) {
    if (!condition.conditions) {
      return true;
    }

    const results = listOf(condition.conditions).map((inner) =>
      check(hass, inner, own)
    );

    // The one result that settles it, whatever the others are
    const settles = condition.condition !== "and";

    const any = results.includes(settles)
      ? settles
      : results.includes(undefined)
        ? undefined
        : !settles;

    return condition.condition === "not" && any !== undefined ? !any : any;
  }

  if (!isKnown(condition)) {
    return undefined;
  }

  switch (condition.condition) {
    case "numeric_state":
      return checkNumber(hass, condition, own);
    case "screen":
      return condition.media_query
        ? matchMedia(condition.media_query).matches
        : false;
    case "user":
      return hass.user ? listOf(condition.users).includes(hass.user.id) : false;
    default:
      return checkState(hass, condition, own);
  }
};

/**
 * Whether all of them hold. One the card doesn't know never hides anything.
 * `own` is the entity a condition is about when it doesn't name one.
 */
export const conditionsHold = (
  hass: HomeAssistant,
  conditions: OneOrMore<Condition> | undefined,
  own: string
) =>
  listOf(conditions).every(
    (condition) => check(hass, condition, own) !== false
  );
