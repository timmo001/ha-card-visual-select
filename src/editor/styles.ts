import { css } from "lit";

/** The headings and spacing of Home Assistant's own card editors. */
export const editorStyles = css`
  :host,
  section {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  :host {
    gap: 28px;
  }
  h3,
  h4,
  p {
    margin: 0;
  }
  h4 {
    font-size: inherit;
    font-weight: var(--ha-font-weight-medium, 500);
  }
  h3 {
    font-size: var(--ha-font-size-l, 16px);
    font-weight: var(--ha-font-weight-medium, 500);
  }
  h3 + p {
    margin-top: -12px;
  }
  p {
    color: var(--secondary-text-color);
  }
  ha-button {
    align-self: flex-start;
  }
  .words {
    display: flex;
    gap: 8px;
  }
  .words label {
    position: relative;
    flex: 1;
  }
  .words input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .words span {
    display: flex;
    box-sizing: border-box;
    align-items: center;
    justify-content: center;
    height: 100%;
    min-height: 36px;
    padding: 4px;
    border: 1px solid var(--divider-color);
    border-radius: var(--ha-border-radius-md, 8px);
    text-align: center;
  }
  .words :checked + span {
    border-color: var(--primary-color);
    box-shadow: inset 0 0 0 1px var(--primary-color);
    background: color-mix(in srgb, var(--primary-color) 16%, transparent);
    font-weight: var(--ha-font-weight-medium, 500);
  }
  .words :focus-visible + span {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  .choice {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .pictured span {
    flex-direction: column;
    gap: 4px;
    padding: 12px 4px 8px;
  }
  .pictured img {
    width: 64px;
    max-width: 100%;
    height: 40px;
  }
  @media (any-pointer: coarse) {
    .words span {
      min-height: 44px;
    }
  }
  @media (forced-colors: active) {
    .words :checked + span {
      border-color: Highlight;
      background: Highlight;
      color: HighlightText;
      forced-color-adjust: none;
    }
  }
`;
