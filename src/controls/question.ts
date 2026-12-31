/**
 * Asks before a pick is sent. It only says what was answered: what's asked, and
 * whether it can still be done, is up to who shows it.
 *
 * @module
 */
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { restPresses } from "./rest";

/** Of a pick: a text is shown with the question. */
export type Confirmation = boolean | string | { text?: string };

/** Written in a way it doesn't know, it still asks. */
export const asksFirst = (confirmation: Confirmation | undefined) =>
  Boolean(confirmation);

export const questionText = (confirmation: Confirmation | undefined) => {
  if (confirmation instanceof Object) {
    return confirmation.text;
  }

  return confirmation === true ? undefined : confirmation || undefined;
};

@customElement("visual-cards-question")
export class VisualCardsQuestion extends LitElement {
  @property() public question = "";

  @property() public text?: string;

  @property() public yes = "OK";

  @property() public no = "Cancel";

  @query("dialog") private _dialog!: HTMLDialogElement;

  private _pressedOutside = false;

  private _answered = false;

  protected override firstUpdated(): void {
    this._dialog.showModal();
    restPresses(this._dialog);
  }

  protected override render() {
    return html`<dialog
      role="alertdialog"
      aria-labelledby="question"
      aria-describedby=${this.text ? "text" : nothing}
      @cancel=${this._refuse}
      @close=${this._refuse}
      @keydown=${this._once}
      @pointerdown=${(ev: Event) => {
        this._pressedOutside = ev.target === ev.currentTarget;
      }}
      @click=${(ev: Event) => {
        if (this._pressedOutside && ev.target === ev.currentTarget) {
          this._refuse(ev);
        }
      }}
    >
      <div class="content">
        <h2 id="question">${this.question}</h2>
        ${this.text ? html`<p id="text">${this.text}</p>` : nothing}
        <div class="answers">
          <button type="button" class="no" autofocus @click=${this._refuse}>
            ${this.no}
          </button>
          <button type="button" class="yes" @click=${this._agree}>
            ${this.yes}
          </button>
        </div>
      </div>
    </dialog>`;
  }

  /** Held down, Enter clicks again and again. */
  private _once = (ev: KeyboardEvent) => {
    if (ev.key === "Enter" && ev.repeat) {
      ev.preventDefault();
    }

    // Escape is for the question, not for what's open below it
    if (ev.key === "Escape") {
      ev.stopPropagation();
    }
  };

  private _agree = () => this._answer(true);

  private _refuse = (ev: Event) => {
    ev.preventDefault();
    this._answer(false);
  };

  private _answer(yes: boolean) {
    if (this._answered) {
      return;
    }

    this._answered = true;

    // Closed by itself, the focus goes back to what asked
    this._dialog.close();
    this.dispatchEvent(new CustomEvent("answered", { detail: { yes } }));
  }

  static override styles = css`
    dialog {
      box-sizing: border-box;
      width: min(320px, 100vw - 40px);
      max-height: calc(100dvh - 48px);
      padding: 0;
      overflow: hidden auto;
      border: none;
      border-radius: var(--ha-dialog-border-radius, 28px);
      background: var(
        --ha-dialog-surface-background,
        var(--card-background-color, #fff)
      );
      color: var(--primary-text-color);
      box-shadow: 0 8px 32px rgb(0 0 0 / 35%);
      white-space: normal;
      text-align: start;
      pointer-events: auto;
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 40%);
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 24px;
    }
    h2,
    p {
      margin: 0;
      overflow-wrap: anywhere;
    }
    h2 {
      font-size: 20px;
      font-weight: var(--ha-font-weight-normal, 400);
      line-height: 28px;
    }
    p {
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-m, 14px);
      line-height: 20px;
      white-space: pre-line;
    }
    .answers {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 12px;
    }
    button {
      min-width: 88px;
      min-height: 44px;
      margin: 0;
      padding: 8px 16px;
      border: 1px solid transparent;
      border-radius: var(--ha-border-radius-pill, 9999px);
      background: none;
      color: var(--primary-color);
      font: inherit;
      font-size: var(--ha-font-size-m, 14px);
      font-weight: var(--ha-font-weight-medium, 500);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .yes {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    @media (forced-colors: active) {
      dialog {
        border: 1px solid CanvasText;
      }
      button {
        border-color: ButtonText;
      }
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-question": VisualCardsQuestion;
  }
}
