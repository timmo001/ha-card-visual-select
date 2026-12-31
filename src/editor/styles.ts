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
  p {
    margin: 0;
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
`;
