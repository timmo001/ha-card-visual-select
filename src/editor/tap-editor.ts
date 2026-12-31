/**
 * The panels of the editors for what a press does, and for the card itself.
 *
 * @module
 */
import { mdiCardOutline, mdiGestureTap } from "@mdi/js";
import { html, nothing, type TemplateResult } from "lit";
import {
  hasTitle,
  type BackgroundConfig,
  type TitleConfig,
} from "../cards/title";
import type { SelectConfig } from "../controls/options";
import { asksFirst, type Confirmation } from "../controls/question";
import { doesSomething, type HomeAssistant } from "../ha/types";
import { wordChoice } from "./choices";
import {
  askingOf,
  CARD_DEFAULTS,
  withAsking,
  withCard,
  withConfirmation,
  withoutDefaultActions,
  type Asking,
} from "./config";
import { form, type Field } from "./form";
import "./panel";
import { words } from "./words";

const OPTION_ACTIONS: Field<SelectConfig>[] = [
  {
    name: "selected_tap_action",
    label: words.selectedTap,
    selector: { ui_action: { default_action: "none" } },
  },
  {
    name: "option_hold_action",
    label: words.optionHold,
    selector: { ui_action: { default_action: "none" } },
  },
  {
    name: "option_double_tap_action",
    label: words.optionDoubleTap,
    helper: words.optionDoubleTapHint,
    selector: { ui_action: { default_action: "none" } },
  },
];

const TITLE_ACTIONS: Field<TitleConfig>[] = [
  {
    name: "tap_action",
    label: words.titleTap,
    selector: { ui_action: { default_action: "more-info" } },
  },
  {
    name: "hold_action",
    label: words.titleHold,
    selector: { ui_action: { default_action: "none" } },
  },
  {
    name: "double_tap_action",
    label: words.titleDoubleTap,
    selector: { ui_action: { default_action: "none" } },
  },
];

const ASKS: Field<Asking> = {
  name: "asks",
  label: words.asks,
  selector: { boolean: {} },
};

const QUESTION: Field<Asking> = {
  name: "question",
  label: words.question,
  helper: words.questionHint,
  selector: { text: {} },
};

/** `inherited` is what an option does when it doesn't say. */
export const confirmationFields = (
  hass: HomeAssistant,
  confirmation: Confirmation | undefined,
  change: (confirmation: Confirmation | undefined) => void,
  inherited?: Confirmation
) => {
  const asking = askingOf(confirmation ?? inherited);

  return form<Asking>(
    hass,
    asking,
    [ASKS, ...(asking.asks ? [QUESTION] : [])],
    (after) => change(withAsking(confirmation, after, inherited))
  );
};

const tapSummary = (config: SelectConfig & TitleConfig, titled: boolean) => {
  const { tap_action, hold_action, double_tap_action } = config;

  const set = [
    asksFirst(config.confirmation) && words.asksSummary,
    doesSomething(config.selected_tap_action) && words.tapSummary,
    doesSomething(config.option_hold_action) && words.holdSummary,
    doesSomething(config.option_double_tap_action) && words.doubleTapSummary,
    titled &&
      (tap_action ?? hold_action ?? double_tap_action) !== undefined &&
      words.title,
  ].filter(Boolean);

  return set.join(", ") || words.nothingExtra;
};

/** `title` holds the fields of the card's title, where there is one. */
export const tapPanel = <Config extends SelectConfig>(
  hass: HomeAssistant,
  config: Config,
  change: (config: Config) => void,
  title?: TemplateResult
) =>
  config.entity
    ? html`<section>
        <visual-cards-panel
          .header=${words.tapHold}
          .icon=${mdiGestureTap}
          .summary=${tapSummary(config, title !== undefined)}
        >
          ${form<Config>(hass, config, OPTION_ACTIONS, (after) =>
            change(withoutDefaultActions(after))
          )}
          ${confirmationFields(hass, config.confirmation, (confirmation) =>
            change(withConfirmation(config, confirmation))
          )}
          ${
            title
              ? html`<h4>${words.title}</h4>
                  ${title}`
              : nothing
          }
        </visual-cards-panel>
      </section>`
    : nothing;

export const titleActions = <Config extends TitleConfig>(
  hass: HomeAssistant,
  config: Config,
  change: (config: Config) => void
) =>
  hasTitle(config)
    ? form<Config>(hass, config, TITLE_ACTIONS, (after) =>
        change(withoutDefaultActions(after))
      )
    : undefined;

const SHOW_NAME: Field<TitleConfig> = {
  name: "show_name",
  label: words.showTitle,
  selector: { boolean: {} },
};

const SHOW_ICON: Field<TitleConfig> = {
  name: "show_icon",
  label: words.showIcon,
  selector: { boolean: {} },
};

const ICON: Field<TitleConfig> = {
  name: "icon",
  label: words.icon,
  selector: { icon: {} },
};

const backgroundOf = ({ background }: BackgroundConfig) =>
  background === "none" ? "none" : "card";

/** `own` is what a card asks in place of whether its title is shown. */
const cardSummary = (config: TitleConfig & BackgroundConfig, own: boolean) =>
  [
    own ? config.name : config.show_name === false && words.noTitle,
    config.show_icon === true && words.withIcon,
    backgroundOf(config) === "none" && words.backgrounds.none,
  ]
    .filter(Boolean)
    .join(", ") || words.asTheme;

export const cardPanel = <Config extends TitleConfig & BackgroundConfig>(
  hass: HomeAssistant,
  config: Config,
  change: (config: Config) => void,
  own?: Field<Config>[]
) => {
  const changed = (after: Config) => change(withCard(config, after));

  return html`<section>
    <visual-cards-panel
      .header=${words.card}
      .icon=${mdiCardOutline}
      .summary=${cardSummary(config, own !== undefined)}
    >
      ${form<Config>(
        hass,
        config,
        [
          ...(own ?? [SHOW_NAME]),
          SHOW_ICON,
          ...(config.show_icon === true ? [ICON] : []),
        ],
        changed,
        CARD_DEFAULTS
      )}
      ${wordChoice(
        words.background,
        words.backgrounds,
        ["card", "none"],
        backgroundOf(config),
        (background) => changed({ ...config, background })
      )}
    </visual-cards-panel>
  </section>`;
};
