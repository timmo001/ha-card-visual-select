/**
 * The options of a select: their order, which ones are shown, and how each one
 * looks.
 *
 * @module
 */
import { mdiClose, mdiEye, mdiEyeOff } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { OptionConfig } from "../controls/options";
import { settingPicture } from "../drawing/picture";
import type { HomeAssistant } from "../ha/types";
import type { PartConfig, Slats } from "../parts";
import {
  moved,
  optionRows,
  positionsNow,
  restPosition,
  savedOptions,
  withPosition,
  withValue,
  type OptionRow,
} from "./config";
import { form, type Field } from "./form";
import "./rows";
import type { Row } from "./rows";
import { words } from "./words";

const LABEL = (own: string): Field<OptionConfig> => ({
  name: "label",
  label: words.label,
  helper: words.labelHint(own),
  selector: { text: {} },
});

const LOOKS: Field<OptionConfig>[] = [
  { name: "icon", label: words.icon, selector: { icon: {} } },
  { name: "color", label: words.color, selector: { ui_color: {} } },
];

const IMAGES = [
  { name: "image", label: words.image, address: words.imageAddress },
  {
    name: "dark_mode_image",
    label: words.imageDark,
    address: words.imageDarkAddress,
  },
] as const;

@customElement("visual-cards-options-editor")
export class VisualCardsOptionsEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property() public entity = "";

  @property({ attribute: false }) public options?: OptionConfig[];

  @property({ attribute: false }) public parts: PartConfig[] = [];

  @property() public slats: Slats = "horizontal";

  /** Icon, color and images too, not only the drawn picture. */
  @property({ type: Boolean }) public looks = false;

  private get _available(): string[] | undefined {
    return this.hass.states[this.entity]?.attributes.options;
  }

  private _change(changed: OptionConfig[]) {
    const options = savedOptions(changed, this._available);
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

    return html`${
        this.looks
          ? // Loads the upload field, which comes with these two selectors
            html`<div hidden>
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
            </div>`
          : nothing
      }
      <visual-cards-rows
        .rows=${rows.map((_, index) => this._row(rows, index))}
        @row-moved=${(ev: CustomEvent<{ from: number; to: number }>) =>
          this._change(
            moved(rows, ev.detail.from, ev.detail.to).map(
              ({ config }) => config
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

  private _row(rows: OptionRow[], index: number): Row {
    const { config, gone } = rows[index];
    const stateObj = this.hass.states[this.entity];

    const own =
      stateObj && !gone
        ? this.hass.formatEntityState(stateObj, config.option)
        : config.option;

    const name = config.label ?? own;

    const change = (changed: OptionConfig) => {
      if (changed !== config) {
        this._change(
          rows.map((row, at) => (at === index ? changed : row.config))
        );
      }
    };

    return {
      // Written by hand, a config can name an option twice
      key: `${config.option} ${rows.slice(0, index).filter((row) => row.config.option === config.option).length}`,
      name,
      secondary: [gone && words.gone, name !== own && own]
        .filter(Boolean)
        .join(" · "),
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
            label: config.hidden ? words.show(name) : words.hide(name),
            path: config.hidden ? mdiEyeOff : mdiEye,
            press: () =>
              change(withValue(config, "hidden", !config.hidden || undefined)),
          },
      content: () => html`
        ${form(this.hass, config, [LABEL(own)], change)}
        ${this.looks ? this._renderLooks(config, change) : nothing}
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
      return settingPicture(picture, this.parts, this.slats);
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
          ${IMAGES.map(
            ({ name, label, address }) => html`
              <ha-picture-upload
                .hass=${this.hass}
                .label=${label}
                .value=${config[name] ?? null}
                .original=${true}
                @change=${(
                  ev: Event & { currentTarget: { value?: string } }
                ) => {
                  ev.stopPropagation();
                  change(withValue(config, name, ev.currentTarget.value));
                }}
              ></ha-picture-upload>
              ${form(
                this.hass,
                config,
                [{ name, label: address, selector: { text: {} } }],
                change
              )}
            `
          )}
        </div>
      </ha-expansion-panel>
    `;
  }

  private _renderPicture(
    config: OptionConfig,
    change: (config: OptionConfig) => void
  ) {
    const { picture } = config;
    const now = positionsNow(this.hass, this.parts);
    const known = Object.keys(now).length > 0;

    const drawn =
      picture ??
      Object.fromEntries(
        this.parts.map((part) => [part.entity, restPosition(part)])
      );

    return html`<div class="drawing ${picture ? "" : "none"}">
        <div class="large">
          ${settingPicture(drawn, this.parts, this.slats)}
        </div>
        <div class="sliders" role="group" aria-label=${words.picture}>
          ${this.parts.map((part) => {
            const value = drawn[part.entity];
            const shown = value ?? restPosition(part);

            const name =
              part.name ??
              this.hass.states[part.entity]?.attributes.friendly_name ??
              part.entity;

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
      ${known ? nothing : html`<p class="hint">${words.cantFill}</p>`}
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
      </div>`;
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
