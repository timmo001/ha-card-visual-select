/**
 * The editor of a select, wherever one is shown: every field but those of the
 * card around it.
 *
 * @module
 */
import { mdiSort, mdiUnfoldMoreHorizontal, mdiViewGridOutline } from "@mdi/js";
import { html, nothing } from "lit";
import {
  canOpen,
  expandMode,
  fitsTileRow,
  hasPicture,
  lookOf,
  orderedOptions,
  picturedParts,
  type OptionConfig,
  type SelectConfig,
} from "../controls/options";
import { historyDays, needsHistory, SORTS, sortOf } from "../controls/order";
import type { HomeAssistant } from "../ha/types";
import type { PartConfig, Slats, StackSide } from "../parts";
import { slatsChoice, wordChoice } from "./choices";
import {
  lookDefaults,
  withFirstSlide,
  withLook,
  withOptions,
  withValue,
} from "./config";
import { form, type Field } from "./form";
import "./history-note";
import "./options-editor";
import "./panel";
import "./parts-editor";
import { words } from "./words";

export const listField: Field<SelectConfig> = {
  name: "entity",
  label: words.list,
  required: true,
  selector: { entity: { filter: { domain: ["input_select", "select"] } } },
};

const COLUMNS: Field<SelectConfig> = {
  name: "columns",
  label: words.columns,
  default: words.columnsDefault,
  selector: { number: { mode: "box", min: 1, max: 12 } },
};

const SHOWN: Field<SelectConfig>[] = [
  { name: "show_label", label: words.showLabels, selector: { boolean: {} } },
  {
    name: "show_picture",
    label: words.showPictures,
    selector: { boolean: {} },
  },
];

const SIZE: Field<SelectConfig> = {
  name: "picture_size",
  label: words.pictureSize,
  required: true,
  selector: {
    select: {
      mode: "dropdown",
      options: (["small", "medium", "large"] as const).map((value) => ({
        value,
        label: words.pictureSizes[value],
      })),
    },
  },
};

const COLOR: Field<SelectConfig> = {
  name: "color",
  label: words.color,
  selector: { ui_color: {} },
};

const COLOR_UNSELECTED: Field<SelectConfig> = {
  name: "color_unselected",
  label: words.colorUnselected,
  selector: { boolean: {} },
};

const EXPANDABLE: Field<SelectConfig> = {
  name: "expandable",
  label: words.expandable,
  selector: { boolean: {} },
};

const CLOSE_ON_SELECT: Field<SelectConfig> = {
  name: "close_on_select",
  label: words.closeOnSelect,
  selector: { boolean: {} },
};

const LOCK_SCROLL: Field<SelectConfig> = {
  name: "lock_scroll",
  label: words.lockScroll,
  helper: words.lockScrollHint,
  selector: { boolean: {} },
};

const EXPANDED: Field<SelectConfig> = {
  name: "expanded",
  label: words.expanded,
  selector: { boolean: {} },
};

const COLLAPSED_COUNT: Field<SelectConfig> = {
  name: "collapsed_count",
  label: words.collapsedCount,
  default: words.collapsedDefault,
  selector: { number: { mode: "box", min: 0, max: 50 } },
};

const SORT = (days: number, helper?: string): Field<SelectConfig> => {
  const labels = words.sorts(days);

  return {
    name: "sort",
    label: words.sort,
    helper,
    required: true,
    selector: {
      select: {
        mode: "dropdown",
        options: SORTS.map((value) => ({ value, label: labels[value] })),
      },
    },
  };
};

const HISTORY: Field<SelectConfig> = {
  name: "history_days",
  label: words.historyDays,
  selector: { number: { mode: "box", min: 1, max: 365 } },
};

const SELECTED_FIRST: Field<SelectConfig> = {
  name: "selected_first",
  label: words.selectedFirst,
  helper: words.selectedFirstHint,
  selector: { boolean: {} },
};

const SHOW_UNLISTED: Field<SelectConfig> = {
  name: "show_unlisted",
  label: words.showUnlisted,
  helper: words.showUnlistedHint,
  selector: { boolean: {} },
};

/** Where the select is shown. */
export interface Place {
  /** In a tile, with one low row for it and other defaults. */
  tile?: boolean;
  /** In a card that can't grow. */
  fixed?: boolean;
}

/** An image keeps its own colors. */
const takesColor = ({ picture, image, icon }: OptionConfig) =>
  Boolean(picture ?? (!image && icon));

/** Only the fields that change something as the select is shown now. */
const lookFields = (
  config: SelectConfig,
  tile?: boolean
): Field<SelectConfig>[] => {
  const { layout, labels, pictures } = lookOf(config, tile);
  const pictured = config.options?.some(hasPicture) ?? false;

  return [
    ...(layout === "grid" || layout === "list" ? [COLUMNS] : []),
    ...(pictured ? SHOWN : []),
    ...(pictured &&
    pictures &&
    layout !== "chips" &&
    // In a tile's row there's one size
    (labels || !tile || config.expandable)
      ? [SIZE]
      : []),
    COLOR,
    ...(pictures && config.options?.some(takesColor) ? [COLOR_UNSELECTED] : []),
  ];
};

const lookPanel = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  change: (config: Config) => void,
  tile?: boolean
) => {
  const { layout } = lookOf(config, tile);

  return html`<visual-cards-panel
    .header=${words.layout}
    .icon=${mdiViewGridOutline}
    .summary=${words.ways[layout]}
  >
    ${wordChoice(
      words.layout,
      words.ways,
      ["grid", "row", "list", "chips"],
      layout,
      (way) => change({ ...config, layout: way })
    )}
    ${form<Config>(hass, config, lookFields(config, tile), change, lookDefaults(config, tile))}
  </visual-cards-panel>`;
};

const openPanel = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  change: (config: Config) => void,
  { tile, fixed }: Place
) => {
  const mode = expandMode(config, tile);
  const { expandable, collapsed_count } = config;
  const shown = lookDefaults(config, tile);

  const count = orderedOptions(
    config,
    hass.states[config.entity]?.attributes.options
  ).length;

  const note =
    count && !canOpen(config, count)
      ? words.allShown
      : mode === "dialog"
        ? words.overHint
        : fixed
          ? words.tooLow
          : undefined;

  return html`<visual-cards-panel
    .header=${words.openClose}
    .icon=${mdiUnfoldMoreHorizontal}
    .summary=${expandable ? words.opens[mode] : words.alwaysOpen}
  >
    ${form<Config>(
      hass,
      config,
      [
        {
          ...EXPANDABLE,
          helper:
            expandable && collapsed_count ? undefined : words.expandableHint,
        },
      ],
      change,
      shown
    )}
    ${
      expandable
        ? html`${wordChoice(
            words.openClose,
            words.opens,
            ["inline", "dialog"],
            mode,
            (way) => change({ ...config, expand_mode: way })
          )}
          ${form<Config>(
            hass,
            config,
            [
              CLOSE_ON_SELECT,
              ...(mode === "inline" ? [EXPANDED] : []),
              ...(mode === "dialog" || fixed ? [LOCK_SCROLL] : []),
            ],
            change,
            shown
          )}
          ${form<Config>(hass, config, [COLLAPSED_COUNT], change)}
          ${note ? html`<p>${note}</p>` : nothing}`
        : nothing
    }
  </visual-cards-panel>`;
};

const orderPanel = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  change: (config: Config) => void
) => {
  const days = historyDays(config);
  const used = needsHistory(config);

  // Closed to only the picked option, it's first already
  const leads =
    !config.expandable || config.collapsed_count || config.selected_first;

  return html`<visual-cards-panel
    .header=${words.order}
    .icon=${mdiSort}
    .summary=${words.sorts(days)[sortOf(config)]}
  >
    ${form<Config>(
      hass,
      config,
      [
        SORT(days, used ? words.sortHint : undefined),
        ...(used ? [HISTORY] : []),
        ...(leads ? [SELECTED_FIRST] : []),
      ],
      change,
      lookDefaults(config)
    )}
    ${
      used
        ? html`<visual-cards-history-note
            .hass=${hass}
            .entity=${config.entity}
            .days=${days}
          ></visual-cards-history-note>`
        : nothing
    }
  </visual-cards-panel>`;
};

/**
 * `first` is what the card around it asks before the select's own fields, which
 * say nothing until there's a list.
 */
export const selectFields = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  first: Field<Config>[],
  change: (config: Config) => void,
  place: Place = {}
) => {
  const { tile } = place;
  const changed = (after: Config) => change(withLook(config, after, tile));

  return html`${first.length ? form<Config>(hass, config, first, change) : nothing}
  ${
    config.entity
      ? html`${lookPanel(hass, config, changed, tile)}
        ${openPanel(hass, config, changed, place)}
        ${tile && !fitsTileRow(config) ? html`<p>${config.expandable ? words.tileOpens : words.tileHeight}</p>` : nothing}
        ${orderPanel(hass, config, changed)}`
      : nothing
  }`;
};

/** The covers the pictures draw, for a select without blinds around it. */
export const pictureCovers = <
  Config extends SelectConfig & { parts?: PartConfig[]; slats?: Slats },
>(
  hass: HomeAssistant,
  config: Config,
  change: (config: Config) => void
) => {
  const pictured = picturedParts(config);
  const parts = config.parts ?? pictured;

  return html`<section>
    <h3>${words.pictureCovers}</h3>
    <p>${words.pictureCoversHint}</p>
    <visual-cards-parts-editor
      .hass=${hass}
      .parts=${parts}
      @parts-changed=${(ev: CustomEvent<{ parts: PartConfig[] }>) => {
        const changed = ev.detail.parts;

        // Left out, the covers come from the pictures again
        change(
          withValue<Config, "parts">(
            withFirstSlide(config, parts, changed),
            "parts",
            changed.length || pictured.length ? changed : undefined
          )
        );
      }}
    ></visual-cards-parts-editor>
    ${
      parts.length
        ? slatsChoice(config.slats, (slats) =>
            change(withValue<Config, "slats">(config, "slats", slats))
          )
        : nothing
    }
  </section>`;
};

export const selectOptions = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  drawn: { parts?: PartConfig[]; slats?: Slats; stack_side?: StackSide },
  change: (config: Config) => void
) =>
  html`<section>
    <h3>${words.options}</h3>
    <visual-cards-options-editor
      .hass=${hass}
      .entity=${config.entity}
      .options=${config.options}
      .onlyListed=${config.show_unlisted === false}
      .confirmation=${config.confirmation}
      .fixed=${sortOf(config) !== "custom"}
      .parts=${drawn.parts ?? picturedParts(config)}
      .slats=${drawn.slats ?? "horizontal"}
      .stackSide=${drawn.stack_side}
      @options-changed=${(ev: CustomEvent<{ options: OptionConfig[] }>) =>
        change(withOptions(config, ev.detail.options))}
    ></visual-cards-options-editor>
    ${
      // Without a list, there would be nothing left to show
      config.options?.length || config.show_unlisted === false
        ? form<Config>(
            hass,
            config,
            [SHOW_UNLISTED],
            (after) => change(withLook(config, after)),
            lookDefaults(config)
          )
        : nothing
    }
  </section>`;
