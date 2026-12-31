/**
 * The covers of a blind: add, remove, put in order and set up each one.
 *
 * @module
 */
import { mdiClose } from "@mdi/js";
import { css, html, LitElement, type PropertyValues } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import type { HomeAssistant } from "../ha/types";
import { isAvailable, type PartConfig } from "../parts";
import { moved, suggestKind, withValue } from "./config";
import { form, type Field } from "./form";
import "./rows";
import type { Row, VisualCardsRows } from "./rows";
import { words } from "./words";

const INVERT: Field<PartConfig> = {
  name: "invert",
  label: words.invert,
  helper: words.invertHint,
  selector: { boolean: {} },
};

@customElement("visual-cards-parts-editor")
export class VisualCardsPartsEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public parts: PartConfig[] = [];

  /** The card moves them, and doesn't only draw them. */
  @property({ type: Boolean }) public moves = false;

  @query("visual-cards-rows") private _rows!: VisualCardsRows;

  /** One for each part: its cover can change, and it stays the same row. */
  private _keys: string[] = [];

  private _lastKey = 0;

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("parts") && this._keys.length !== this.parts.length) {
      this._keys = this.parts.map(() => this._newKey());
    }
  }

  private _newKey() {
    this._lastKey += 1;

    return String(this._lastKey);
  }

  private _change(parts: PartConfig[], keys = this._keys) {
    this._keys = keys;
    this.parts = parts;
    this.dispatchEvent(new CustomEvent("parts-changed", { detail: { parts } }));
  }

  protected override render() {
    return html`<visual-cards-rows
        .rows=${this.parts.map((part, index) => this._row(part, index))}
        @row-moved=${(ev: CustomEvent<{ from: number; to: number }>) => {
          const { from, to } = ev.detail;
          this._change(
            moved(this.parts, from, to),
            moved(this._keys, from, to)
          );
        }}
      ></visual-cards-rows>
      ${
        // Made anew after each cover, so it's empty for the next one
        keyed(
          this.parts.length,
          html`<ha-selector
            .hass=${this.hass}
            .label=${words.addCover}
            .required=${false}
            .selector=${this._coverSelector()}
            @value-changed=${this._add}
          ></ha-selector>`
        )
      }`;
  }

  private _coverSelector(own?: string) {
    return {
      entity: {
        filter: { domain: "cover" },
        exclude_entities: this.parts
          .map(({ entity }) => entity)
          .filter((entity) => entity !== own),
      },
    };
  }

  private _row(part: PartConfig, index: number): Row {
    const stateObj = this.hass.states[part.entity];
    const name = part.name ?? stateObj?.attributes.friendly_name ?? part.entity;

    return {
      key: this._keys[index],
      name,
      secondary: isAvailable(stateObj)
        ? undefined
        : stateObj
          ? this.hass.formatEntityState(stateObj)
          : words.notFound,
      summary: [
        words.kinds[part.kind],
        ...(this.moves && part.invert === true ? [words.inverted] : []),
      ].join(", "),
      button: {
        label: words.remove(name),
        path: mdiClose,
        press: () => {
          this._change(
            this.parts.filter((_, at) => at !== index),
            this._keys.filter((_, at) => at !== index)
          );
        },
      },
      content: () =>
        form(
          this.hass,
          part,
          [
            {
              name: "entity",
              label: words.cover,
              required: true,
              selector: this._coverSelector(part.entity),
            },
            {
              name: "name",
              label: words.coverName,
              default: stateObj?.attributes.friendly_name ?? part.entity,
              selector: { text: {} },
            },
            {
              name: "kind",
              label: words.kind,
              required: true,
              selector: {
                select: {
                  mode: "list",
                  options: Object.entries(words.kinds).map(
                    ([value, label]) => ({ value, label })
                  ),
                },
              },
            },
            ...(this.moves ? [INVERT] : []),
          ],
          (changed) => {
            const saved = withValue(
              changed,
              "invert",
              changed.invert === false ? undefined : changed.invert
            );

            this._change(
              this.parts.map((other, at) => (at === index ? saved : other))
            );
          }
        ),
    };
  }

  private _add = (ev: CustomEvent<{ value?: string }>) => {
    ev.stopPropagation();
    const entity = ev.detail.value;

    if (!entity) {
      return;
    }

    const key = this._newKey();

    this._change(
      [
        ...this.parts,
        { entity, kind: suggestKind(entity, this.hass.states[entity]) },
      ],
      [...this._keys, key]
    );
    this.updateComplete.then(() => this._rows.open(key)).catch(() => undefined);
  };

  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-parts-editor": VisualCardsPartsEditor;
  }
}
