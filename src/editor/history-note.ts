/**
 * Says so when Home Assistant's history has nothing to put a list in order by.
 *
 * @module
 */
import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { fetchHistory, usageOf } from "../controls/order";
import type { HomeAssistant } from "../ha/types";
import { words } from "./words";

@customElement("visual-cards-history-note")
export class VisualCardsHistoryNote extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property() public entity = "";

  @property({ type: Number }) public days = 0;

  @state() private _empty = false;

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("entity") || changed.has("days")) {
      void this._look();
    }
  }

  private async _look() {
    const { entity, days } = this;

    const past = await fetchHistory(this.hass, entity, days).catch(() => []);

    if (entity === this.entity && days === this.days) {
      this._empty = !usageOf(past).picks.size;
    }
  }

  protected override render() {
    return this._empty ? html`<p>${words.noHistory}</p>` : nothing;
  }

  static override styles = css`
    p {
      margin: 0;
      color: var(--secondary-text-color);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-history-note": VisualCardsHistoryNote;
  }
}
