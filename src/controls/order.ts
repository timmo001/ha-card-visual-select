/**
 * The order of a select's options, and what Home Assistant's history says about
 * when each was used.
 *
 * @module
 */
import type { HomeAssistant } from "../ha/types";

export const SORTS = [
  "custom",
  "entity",
  "name",
  "last_used",
  "most_used",
] as const;

export type Sort = (typeof SORTS)[number];

/** As long as Home Assistant keeps its history, unless it's told otherwise. */
export const HISTORY_DAYS = 10;

const DAY = 24 * 60 * 60 * 1000;

/** A state and when it began, in seconds. */
export interface Past {
  state: string;
  at: number;
}

/** How often each option was picked, and its place in time: higher is later. */
export interface Usage {
  picks: ReadonlyMap<string, number>;
  last: ReadonlyMap<string, number>;
}

export const sortOf = ({ sort }: { sort?: Sort }): Sort =>
  sort && SORTS.includes(sort) ? sort : "custom";

export const needsHistory = (config: { sort?: Sort }) =>
  ["last_used", "most_used"].includes(sortOf(config));

export const historyDays = ({ history_days }: { history_days?: number }) =>
  Number(history_days) > 0 ? Number(history_days) : HISTORY_DAYS;

/** Fails when the history is off, or the connection is gone. */
export const fetchHistory = async (
  hass: HomeAssistant,
  entity: string,
  days: number
): Promise<Past[]> => {
  const answer = await hass.callWS?.({
    type: "history/history_during_period",
    start_time: new Date(Date.now() - days * DAY).toISOString(),
    entity_ids: [entity],
    minimal_response: true,
    no_attributes: true,
  });

  return (answer?.[entity] ?? []).map(({ s, lu, lc }) => ({
    state: s,
    at: lc ?? lu,
  }));
};

/** The same moment comes back from the history a hair off. */
const SAME = 0.001;

/**
 * The history with what the card saw itself: Home Assistant writes a change
 * down some seconds later.
 */
export const withSeen = (history: Past[], seen: Past[]): Past[] => {
  const end = history[history.length - 1]?.at ?? -Infinity;

  return [...history, ...seen.filter(({ at }) => at > end + SAME)];
};

/**
 * The first option was there when the time began: used, but nobody picked it.
 * Coming back from unavailable to the same option isn't a new use.
 */
export const usageOf = (past: Past[]): Usage => {
  const picks = new Map<string, number>();
  const last = new Map<string, number>();
  let current: string | undefined;

  past.forEach(({ state }, index) => {
    if (state === "unavailable" || state === "unknown" || state === current) {
      return;
    }

    if (current !== undefined) {
      picks.set(state, (picks.get(state) ?? 0) + 1);
    }

    last.set(state, index);

    current = state;
  });

  return { picks, last };
};

/** `items` come in the custom order, which decides between equals. */
export const sorted = <Item extends { option: string }>(
  items: Item[],
  sort: Sort,
  {
    available,
    usage,
    nameOf,
    language,
  }: {
    available: string[];
    usage?: Usage;
    nameOf: (item: Item) => string;
    language?: string;
  }
): Item[] => {
  const most = (counts?: ReadonlyMap<string, number>) => (a: Item, b: Item) =>
    (counts?.get(b.option) ?? -1) - (counts?.get(a.option) ?? -1);

  switch (sort) {
    case "entity":
      return [...items].sort(
        (a, b) => available.indexOf(a.option) - available.indexOf(b.option)
      );
    case "name": {
      const { compare } = new Intl.Collator(language, { numeric: true });

      return [...items].sort((a, b) => compare(nameOf(a), nameOf(b)));
    }

    case "last_used":
      return [...items].sort(most(usage?.last));
    case "most_used":
      return [...items].sort(most(usage?.picks));
    default:
      return items;
  }
};
