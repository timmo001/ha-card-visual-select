/**
 * A group of fields that folds away. Closed, it says what is set.
 *
 * @module
 */
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";

@customElement("visual-cards-panel")
export class VisualCardsPanel extends LitElement {
  @property() public header = "";

  @property() public icon = "";

  @property() public summary = "";

  @state() private _open = false;

  protected override render() {
    return html`<ha-expansion-panel
      outlined
      @expanded-will-change=${(ev: CustomEvent<{ expanded: boolean }>) => {
        // Not a panel inside this one
        if (ev.target === ev.currentTarget) {
          this._open = ev.detail.expanded;
        }
      }}
    >
      <ha-svg-icon slot="leading-icon" .path=${this.icon}></ha-svg-icon>
      <div class="header" slot="header">
        <span>${this.header}</span>
        ${this._open ? nothing : html`<span class="summary">${this.summary}</span>`}
      </div>
      <div class="content"><slot></slot></div>
    </ha-expansion-panel>`;
  }

  static override styles = css`
    :host {
      display: block;
    }
    ha-expansion-panel {
      --expansion-panel-content-padding: 0 12px;
    }
    ha-svg-icon {
      margin-inline-end: 12px;
      color: var(--secondary-text-color);
    }
    .header {
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
    .summary {
      margin-inline-end: 8px;
      color: var(--secondary-text-color);
      font-weight: var(--ha-font-weight-normal, 400);
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding-block: 8px 12px;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-panel": VisualCardsPanel;
  }
}
