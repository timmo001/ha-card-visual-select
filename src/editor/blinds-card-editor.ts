/**
 * The editor of `custom:blinds-card`. It never calls an action.
 *
 * @module
 */
import { mdiEyeOutline } from "@mdi/js";
import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { SelectConfig } from "../controls/options";
import { configChanged, hasFixedRows, type HomeAssistant } from "../ha/types";
import type { PartConfig } from "../parts";
import {
  BLINDS_DEFAULTS,
  hasTicks,
  withBlinds,
  withFirstSlide,
  withStops,
  withValue,
  type BlindsConfig,
} from "./config";
import { form, type Field } from "./form";
import "./panel";
import "./parts-editor";
import {
  layoutChoice,
  slatsChoice,
  stackSideChoice,
  wordChoice,
} from "./choices";
import { listField, selectFields, selectOptions } from "./select-editor";
import { editorStyles } from "./styles";
import { cardPanel, tapPanel } from "./tap-editor";
import { words } from "./words";

const CARD: Field<BlindsConfig>[] = [
  { name: "name", label: words.selectName, selector: { text: {} } },
  { name: "color", label: words.color, selector: { ui_color: {} } },
];

const showFields = (stopsStay: boolean): Field<BlindsConfig>[] => [
  { name: "show_name", label: words.coverNames, selector: { boolean: {} } },
  { name: "show_position", label: words.positions, selector: { boolean: {} } },
  {
    name: "show_stop",
    label: words.stops,
    helper: stopsStay ? words.stopsStay : words.stopsHint,
    disabled: stopsStay,
    selector: { boolean: {} },
  },
];

const TICKS: Field<BlindsConfig> = {
  name: "show_ticks",
  label: words.ticks,
  selector: { boolean: {} },
};

const showSummary = (config: BlindsConfig, ticks: boolean) =>
  (["show_name", "show_position", "show_stop", "show_ticks"] as const)
    .flatMap((key) =>
      config[key] === false && (ticks || key !== "show_ticks")
        ? [words.hidden[key]]
        : []
    )
    .join(", ") || words.everything;

@customElement("blinds-card-editor")
export class BlindsCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private _config?: BlindsConfig;

  /** Throwing sends the person to the code editor. */
  public setConfig(config: BlindsConfig): void {
    if (config.parts !== undefined && !Array.isArray(config.parts)) {
      throw new Error("Set parts to a list of covers");
    }

    this._config = config;
  }

  private _change = (config: BlindsConfig) => {
    if (this._config && config !== this._config) {
      this._config = withBlinds(this._config, config);
      configChanged(this, this._config);
    }
  };

  protected override render() {
    const { hass, _config: config } = this;

    if (!hass || !config) {
      return nothing;
    }

    const { parts = [], setting, slats = "horizontal", stack_side } = config;
    const ticks = hasTicks(config);
    const shown = withStops(config);
    const show = showFields(config.show_name === false);

    const changeSetting = (changed: SelectConfig | undefined) =>
      this._change(withValue(config, "setting", changed));

    return html`
      ${layoutChoice(config.layout, (layout) =>
        this._change(withValue(config, "layout", layout))
      )}
      ${slatsChoice(config.slats, (value) =>
        this._change(withValue(config, "slats", value))
      )}
      <section>
        <h3>${words.covers}</h3>
        <p>${parts.length ? words.coversHint : words.noCovers}</p>
        <visual-cards-parts-editor
          moves
          .hass=${hass}
          .parts=${parts}
          @parts-changed=${(ev: CustomEvent<{ parts: PartConfig[] }>) =>
            this._change({
              ...withFirstSlide(config, parts, ev.detail.parts),
              parts: ev.detail.parts,
            })}
        ></visual-cards-parts-editor>
        ${
          slats === "vertical"
            ? stackSideChoice(stack_side, (side) =>
                this._change(withValue(config, "stack_side", side))
              )
            : nothing
        }
      </section>
      <section>
        <h3>${words.setting}</h3>
        <p>${words.settingHint}</p>
        ${selectFields<SelectConfig>(
          hass,
          setting ?? { entity: "" },
          [{ ...listField, required: Boolean(setting) }],
          changeSetting,
          { fixed: hasFixedRows(config) }
        )}
        ${
          setting
            ? html`${wordChoice(
                  words.settingPosition,
                  words.settingPositions,
                  ["top", "bottom"],
                  config.setting_position === "bottom" ? "bottom" : "top",
                  (position) =>
                    this._change(
                      withValue(config, "setting_position", position)
                    )
                )}
                <ha-button
                  appearance="plain"
                  @click=${() => changeSetting(undefined)}
                  >${words.removeSetting}</ha-button
                >`
            : nothing
        }
      </section>
      ${
        setting
          ? html`${selectOptions(hass, setting, { parts, slats, stack_side }, changeSetting)}
            ${tapPanel(hass, setting, changeSetting)}`
          : nothing
      }
      <section>
        <visual-cards-panel
          .header=${words.shown}
          .icon=${mdiEyeOutline}
          .summary=${showSummary(shown, ticks)}
        >
          ${form(hass, shown, ticks ? [...show, TICKS] : show, this._change, BLINDS_DEFAULTS)}
        </visual-cards-panel>
      </section>
      ${cardPanel(hass, config, this._change, CARD)}
    `;
  }

  static override styles = editorStyles;
}

declare global {
  interface HTMLElementTagNameMap {
    "blinds-card-editor": BlindsCardEditor;
  }
}
