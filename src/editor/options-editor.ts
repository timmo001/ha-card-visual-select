/**
 * The options of a select: their order, which ones are shown, and how each one
 * looks.
 *
 * @module
 */
import { mdiClose, mdiEye, mdiEyeOff } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { listOf, unknownConditions } from "../controls/conditions";
import type { OptionConfig } from "../controls/options";
import type { Confirmation } from "../controls/question";
import { settingPicture } from "../drawing/picture";
import type { HomeAssistant } from "../ha/types";
import type { PartConfig, Slats, StackSide } from "../parts";
import {
  moved,
  optionRows,
  positionsNow,
  restPosition,
  savedOptions,
  stateFields,
  withPosition,
  withStateFields,
  withValue,
  type OptionRow,
  type StateFields,
} from "./config";
import { form, type Field } from "./form";
import "./rows";
import type { Row } from "./rows";
import { confirmationFields } from "./tap-editor";
import { words } from "./words";

const LABEL = (own: string): Field<OptionConfig> => ({
  name: "label",
  label: words.label,
  default: own,
  selector: { text: {} },
});

const LOOKS: Field<OptionConfig>[] = [
  { name: "icon", label: words.icon, selector: { icon: {} } },
  { name: "color", label: words.color, selector: { ui_color: {} } },
];

const ADDRESS = (name: "image" | "dark_mode_image"): Field<OptionConfig> => ({
  name,
  label: words.imageAddress,
  selector: { text: {} },
});

const ENTITY: Field<StateFields> = {
  name: "entity",
  label: words.visibilityEntity,
  selector: { entity: {} },
};

const YAML: Field<OptionConfig> = {
  name: "visibility",
  label: words.visibilityYaml,
  selector: { object: {} },
};

/** The domains whose entities are on or off, which they don't say. */
const ON_OFF = /^(binary_sensor|input_boolean|switch|light|fan|automation)\./;

/** Any other state can be typed. */
const STATES = (
  hass: HomeAssistant,
  { entity = "", states = [] }: StateFields
): Field<StateFields> => {
  const stateObj = hass.states[entity];

  const listed: string[] =
    stateObj?.attributes.options ?? (ON_OFF.test(entity) ? ["on", "off"] : []);

  return {
    name: "states",
    label: words.visibilityStates,
    selector: {
      select: {
        mode: "dropdown",
        multiple: true,
        custom_value: true,
        options: [
          ...new Set([
            ...listed,
            ...(stateObj ? [stateObj.state] : []),
            ...states,
          ]),
        ].map((value) => ({
          value,
          label: stateObj ? hass.formatEntityState(stateObj, value) : value,
        })),
      },
    },
  };
};

/** Without a state to check yet, an option still shows all the time. */
const isConditional = ({ visibility }: OptionConfig) => {
  const fields = stateFields(visibility);

  return !fields || Boolean(fields.states?.length);
};

/** The address of an uploaded image says nothing to a person. */
const isUploaded = (address: string) =>
  /^\/api\/image\/serve\/[\da-f]{32}\//.test(address);

@customElement("visual-cards-options-editor")
export class VisualCardsOptionsEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property() public entity = "";

  @property({ attribute: false }) public options?: OptionConfig[];

  @property({ attribute: false }) public parts: PartConfig[] = [];

  @property() public slats: Slats = "horizontal";

  @property({ attribute: false }) public stackSide?: StackSide;

  /** The card leaves out what the config doesn't name. */
  @property({ type: Boolean }) public onlyListed = false;

  /** What the select asks before every pick. An option can differ. */
  @property({ attribute: false }) public confirmation?: Confirmation;

  /** The order comes from something else. */
  @property({ type: Boolean }) public fixed = false;

  /** The options whose conditions are edited as YAML. */
  @state() private _asYaml: ReadonlySet<string> = new Set();

  private get _available(): string[] | undefined {
    return this.hass.states[this.entity]?.attributes.options;
  }

  private _change(changed: OptionConfig[]) {
    const options = savedOptions(changed, this._available, this.onlyListed);
    this.options = options;
    this.dispatchEvent(
      new CustomEvent("options-changed", { detail: { options } })
    );
  }

  protected override render() {
    const rows = optionRows(this.options, this._available);

    if (!rows.length) {
      return html`<p class="hint">${words.noOptions}</p>`;
    }

    // The hidden part loads the upload field, which comes with these selectors
    return html`<div hidden>
        <ha-selector
          .hass=${this.hass}
          .selector=${{ image: {} }}
        ></ha-selector>
        <ha-selector
          .hass=${this.hass}
          .selector=${{
            media: { accept: ["image/*"], image_upload: true },
          }}
        ></ha-selector>
      </div>
      <visual-cards-rows
        .rows=${rows.map((_, index) => this._row(rows, index))}
        .fixed=${this.fixed}
        @row-moved=${(ev: CustomEvent<{ from: number; to: number }>) =>
          this._change(
            this._named(
              moved(rows, ev.detail.from, ev.detail.to),
              rows[ev.detail.from]
            )
          )}
      ></visual-cards-rows>
      ${
        rows.filter(({ gone }) => gone).length > 1
          ? html`<ha-button
              appearance="plain"
              @click=${() =>
                this._change(
                  rows.flatMap(({ config, gone, listed }) =>
                    listed && !gone ? [config] : []
                  )
                )}
              >${words.removeGone}</ha-button
            >`
          : nothing
      }`;
  }

  /** Naming an option shows it when only those are, so only `row` gets named. */
  private _named(rows: OptionRow[], row: OptionRow) {
    return rows.flatMap((one) =>
      one.listed || one === row || !this.onlyListed ? [one.config] : []
    );
  }

  private _row(rows: OptionRow[], index: number): Row {
    const { config, gone, listed } = rows[index];
    const out = this.onlyListed && !listed;
    const stateObj = this.hass.states[this.entity];

    const own =
      stateObj && !gone
        ? this.hass.formatEntityState(stateObj, config.option)
        : config.option;

    const name = config.label ?? own;

    const change = (changed: OptionConfig) => {
      if (changed !== config) {
        const row = { ...rows[index], config: changed };

        this._change(
          this._named(
            rows.map((other, at) => (at === index ? row : other)),
            row
          )
        );
      }
    };

    return {
      // Written by hand, a config can name an option twice
      key: `${config.option} ${rows.slice(0, index).filter((row) => row.config.option === config.option).length}`,
      name,
      secondary:
        [gone && words.gone, out && words.notListed, name !== own && own]
          .filter(Boolean)
          .join(" · ") || undefined,
      summary: isConditional(config) ? words.sometimes : undefined,
      picture: this._renderSmall(config),
      button: gone
        ? {
            label: words.remove(name),
            path: mdiClose,
            press: () =>
              this._change(
                rows.flatMap((row, at) =>
                  row.listed && at !== index ? [row.config] : []
                )
              ),
          }
        : {
            label: config.hidden || out ? words.show(name) : words.hide(name),
            path: config.hidden || out ? mdiEyeOff : mdiEye,
            press: () =>
              change(
                out
                  ? { ...config }
                  : withValue(config, "hidden", !config.hidden || undefined)
              ),
          },
      content: () => html`
        ${form(this.hass, config, [LABEL(own)], change)}
        ${this._renderLooks(config, change)}
        ${this._renderVisibility(config, change)}
        ${confirmationFields(
          this.hass,
          config.confirmation,
          (confirmation) =>
            change(withValue(config, "confirmation", confirmation)),
          this.confirmation
        )}
        ${this.parts.length ? this._renderPicture(config, change) : nothing}
      `,
    };
  }

  private _renderSmall({
    picture,
    image,
    dark_mode_image,
    icon,
  }: OptionConfig) {
    if (picture) {
      return settingPicture(picture, this.parts, this.slats, this.stackSide);
    }

    if (image) {
      const dark = this.hass.themes?.darkMode && dark_mode_image;

      return html`<img alt="" src=${dark ? dark_mode_image : image} />`;
    }

    return icon ? html`<ha-icon .icon=${icon}></ha-icon>` : undefined;
  }

  private _renderLooks(
    config: OptionConfig,
    change: (config: OptionConfig) => void
  ) {
    return html`
      ${config.picture ? html`<p class="hint">${words.shownFirst}</p>` : nothing}
      ${form(this.hass, config, LOOKS, change)}
      <ha-expansion-panel outlined .header=${words.image}>
        <div class="images">
          ${this._renderImage("image", config, change)}
          <div class="images" role="group" aria-labelledby="dark">
            <span id="dark">${words.imageDark}</span>
            ${this._renderImage("dark_mode_image", config, change)}
          </div>
        </div>
      </ha-expansion-panel>
    `;
  }

  /** Fields for the states of one entity, and YAML for everything else. */
  private _renderVisibility(
    config: OptionConfig,
    change: (config: OptionConfig) => void
  ) {
    const { option, visibility } = config;
    const fields = stateFields(visibility);
    const asYaml = !fields || this._asYaml.has(option);
    const unfinished = fields?.entity && !fields.states?.length;
    const unknown = unfinished ? [] : unknownConditions(visibility);

    const save = (after: OptionConfig["visibility"]) =>
      change(
        withValue(
          config,
          "visibility",
          listOf(after).length ? after : undefined
        )
      );

    return html`<ha-expansion-panel
      outlined
      .header=${words.visibility}
      .secondary=${isConditional(config) ? words.sometimes : words.always}
    >
      <div class="images">
        ${
          asYaml
            ? form(this.hass, config, [YAML], (after) => save(after.visibility))
            : form(
                this.hass,
                fields,
                [ENTITY, ...(fields.entity ? [STATES(this.hass, fields)] : [])],
                (after) => save(withStateFields(fields, after))
              )
        }
        ${unfinished ? html`<p class="hint">${words.visibilityUnfinished}</p>` : nothing}
        ${unknown.length ? html`<p class="hint">${words.cantCheck(unknown)}</p>` : nothing}
        <p class="hint">${words.visibilityHint}</p>
        ${
          fields
            ? html`<div class="buttons">
                <ha-button
                  appearance="plain"
                  @click=${() => {
                    const others = [...this._asYaml].filter(
                      (name) => name !== option
                    );

                    this._asYaml = new Set(
                      asYaml ? others : [...others, option]
                    );
                  }}
                  >${asYaml ? words.asFields : words.asYaml}</ha-button
                >
              </div>`
            : nothing
        }
      </div>
    </ha-expansion-panel>`;
  }

  /**
   * One field for each image: an address that was typed, or the upload box. The
   * address comes first, so that it stays put when typing takes the box away.
   */
  private _renderImage(
    name: "image" | "dark_mode_image",
    config: OptionConfig,
    change: (config: OptionConfig) => void
  ) {
    const address = config[name];
    const uploaded = address !== undefined && isUploaded(address);

    return html`
      ${uploaded ? nothing : form(this.hass, config, [ADDRESS(name)], change)}
      ${
        uploaded || !address
          ? html`<ha-picture-upload
              .hass=${this.hass}
              .value=${address ?? null}
              .original=${true}
              @change=${(ev: Event & { currentTarget: { value?: string } }) => {
                ev.stopPropagation();
                change(withValue(config, name, ev.currentTarget.value));
              }}
            ></ha-picture-upload>`
          : nothing
      }
    `;
  }

  private _renderPicture(
    config: OptionConfig,
    change: (config: OptionConfig) => void
  ) {
    const { picture } = config;
    const now = positionsNow(this.hass, this.parts);

    const nameOf = (part: PartConfig) =>
      part.name ??
      this.hass.states[part.entity]?.attributes.friendly_name ??
      part.entity;

    const silent = this.parts.filter(({ entity }) => !(entity in now));
    const known = silent.length < this.parts.length;

    const drawn =
      picture ??
      Object.fromEntries(
        this.parts.map((part) => [part.entity, restPosition(part)])
      );

    return html`<div class="drawing ${picture ? "" : "none"}">
        <div class="large">
          ${settingPicture(drawn, this.parts, this.slats, this.stackSide)}
        </div>
        <div class="sliders" role="group" aria-label=${words.picture}>
          ${this.parts.map((part) => {
            const value = drawn[part.entity];
            const shown = value ?? restPosition(part);
            const name = nameOf(part);

            return html`<label class="slider">
              <span
                >${name}<output
                  >${value === undefined ? words.notInPicture : `${shown}%`}</output
                ></span
              >
              <input
                type="range"
                min="0"
                max="100"
                aria-label=${name}
                aria-valuetext=${`${shown}%`}
                .value=${String(shown)}
                @input=${(ev: Event & { currentTarget: HTMLInputElement }) =>
                  change(
                    withValue(
                      config,
                      "picture",
                      withPosition(
                        picture,
                        this.parts,
                        part.entity,
                        ev.currentTarget.valueAsNumber
                      )
                    )
                  )}
              />
            </label>`;
          })}
        </div>
      </div>
      ${picture ? nothing : html`<p class="hint">${words.noPicture}</p>`}
      <div class="buttons">
        <ha-button
          appearance="filled"
          .disabled=${!known}
          @click=${() =>
            change(withValue(config, "picture", { ...picture, ...now }))}
          >${words.fill}</ha-button
        >
        ${
          picture
            ? html`<ha-button
                appearance="plain"
                @click=${() => change(withValue(config, "picture", undefined))}
                >${words.removePicture}</ha-button
              >`
            : nothing
        }
      </div>
      ${
        silent.length
          ? html`<p class="hint">
              ${known ? words.cantFillAll(silent.map(nameOf)) : words.cantFill}
            </p>`
          : nothing
      }`;
  }

  static override styles = css`
    :host {
      display: block;
    }
    .hint {
      margin: 0;
      color: var(--secondary-text-color);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-options-editor": VisualCardsOptionsEditor;
  }
}
