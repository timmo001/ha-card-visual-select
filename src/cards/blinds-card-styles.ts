import { css } from "lit";

export const blindsCardStyles = css`
  :host {
    --blinds-color: var(--state-cover-active-color, var(--primary-color));
  }
  ha-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    height: 100%;
    box-sizing: border-box;
    padding: 10px;
  }

  visual-cards-options {
    --visual-cards-color: var(--blinds-color);
  }

  p {
    margin: 0;
    padding: 2px;
    color: var(--secondary-text-color);
  }

  .columns {
    display: flex;
    gap: 8px;
  }
  .column {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .sliders .columns {
    justify-content: space-evenly;
  }

  /* The name, with the value, on the stop button if it has one */
  .foot {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
  }
  .name,
  .stop {
    margin: 0;
    border: none;
    font: inherit;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .name {
    min-width: 44px;
    max-width: 100%;
    padding: 4px 8px 0;
    background: none;
    color: var(--primary-text-color);
    font-size: var(--ha-font-size-m, 14px);
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: 20px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name:focus-visible,
  .stop:focus-visible {
    border-radius: 8px;
    outline: 2px solid var(--primary-color);
  }
  .value,
  .stop {
    box-sizing: border-box;
    height: 32px;
    font-size: var(--ha-font-size-s, 12px);
    line-height: 32px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .value {
    color: var(--secondary-text-color);
  }
  .stop {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 44px;
    padding: 0 14px;
    border-radius: 16px;
    background: color-mix(in srgb, var(--disabled-color) 20%, transparent);
    color: var(--primary-text-color);
  }
  .stop svg {
    width: 10px;
    height: 10px;
    fill: var(--blinds-color);
  }

  /* The drawing */
  .pane {
    position: relative;
    height: 150px;
    border: 4px solid
      color-mix(
        in srgb,
        var(--disabled-color) 30%,
        var(--card-background-color)
      );
    border-radius: 8px;
  }
  .pane visual-cards-window {
    height: 100%;
    border-radius: 3px;
  }
  .pane.gone visual-cards-window {
    filter: grayscale(1);
    opacity: 0.35;
  }
  /* Why the drawing is grey */
  .note {
    position: absolute;
    inset: auto 8px 8px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px;
    font-size: var(--ha-font-size-s, 12px);
    line-height: 20px;
    pointer-events: none;
  }
  .note span {
    padding: 0 8px;
    border-radius: 10px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
  }
  .pane visual-cards-slider {
    position: absolute;
    inset: 0;
    border-radius: 4px;
  }
  .gauge {
    position: absolute;
    inset-block: 14px 10px;
    right: 14px;
    width: 8px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.22);
    transition: background-color 180ms;
  }
  .ball {
    position: absolute;
    left: -10px;
    bottom: calc(var(--at) * (100% - 24px));
    width: 28px;
    height: 24px;
    border-radius: 12px;
    touch-action: none;
    background: #fff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
    transition: transform 180ms;
  }
  .ball::before {
    content: "";
    position: absolute;
    inset: -10px -8px;
  }
  .ball::after {
    content: "";
    position: absolute;
    inset: 9px 8px;
    border-block: 2px solid #5f6a74;
  }
  visual-cards-slider[held] .gauge {
    background: rgba(0, 0, 0, 0.45);
  }
  visual-cards-slider[held] .ball {
    transform: scale(1.15);
  }
  .door {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .door .pane {
    height: 180px;
  }
  .grip {
    position: absolute;
    top: 50%;
    left: calc((var(--stack) + var(--at) * (1 - var(--stack))) * 100% - 12px);
    width: 24px;
    height: 44px;
    margin-top: -22px;
    border-radius: 12px;
    touch-action: pan-y;
    background: #fff;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
    transform: translateX(calc(var(--at) * -8px));
  }
  .grip.right {
    right: calc((var(--stack) + var(--at) * (1 - var(--stack))) * 100% - 12px);
    left: auto;
    transform: translateX(calc(var(--at) * 8px));
  }
  .grip::before {
    content: "";
    position: absolute;
    inset: 14px 9px;
    border-inline: 2px solid #5f6a74;
  }
  /* 44 px to take hold of */
  .grip::after {
    content: "";
    position: absolute;
    inset: 0 -10px;
  }

  /* The sliders */
  .slider {
    border-radius: var(--ha-border-radius-lg, 12px);
  }
  .track {
    position: relative;
    height: 42px;
    border-radius: var(--ha-border-radius-lg, 12px);
    overflow: hidden;
    background: color-mix(in srgb, var(--disabled-color) 20%, transparent);
  }
  .track.upright {
    width: 72px;
    height: 180px;
    margin: 0 auto;
  }
  .sliders .slider {
    width: 72px;
    align-self: center;
  }
  .ticks {
    position: absolute;
    inset: 0 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .upright .ticks {
    inset: 8px 0;
    flex-direction: column;
  }
  .ticks svg {
    width: 18px;
    height: 18px;
    overflow: visible;
  }
  .upright .ticks svg {
    width: 20px;
    height: 20px;
  }
  .ticks line {
    stroke: var(--secondary-text-color);
    stroke-width: 2.5;
    stroke-linecap: round;
    opacity: 0.75;
  }
  .bar {
    position: absolute;
    inset: 0;
    width: calc(16px + var(--at) * (100% - 16px));
    background: var(--blinds-color);
    opacity: 0.45;
  }
  .right .bar {
    left: auto;
    width: calc(16px + (1 - var(--at)) * (100% - 16px));
  }
  .upright .bar {
    width: auto;
    top: 0;
    bottom: calc(var(--at) * (100% - 16px));
  }
  /* 44 px to take hold of, always within the track, around the handle */
  .knob {
    position: absolute;
    inset-block: 0;
    left: calc(var(--at) * (100% - 44px));
    width: 44px;
    touch-action: pan-y;
  }
  .upright .knob {
    inset: auto 0 calc(var(--at) * (100% - 44px));
    width: auto;
    height: 44px;
    touch-action: none;
  }
  .handle {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(var(--at) * 28px);
    width: 16px;
    border-radius: 8px;
    background: var(--blinds-color);
  }
  .handle::after {
    content: "";
    position: absolute;
    top: 25%;
    bottom: 25%;
    left: 6px;
    width: 4px;
    border-radius: 2px;
    background: #fff;
  }
  .upright .handle {
    top: auto;
    right: 0;
    bottom: calc(var(--at) * 28px);
    left: 0;
    width: auto;
    height: 16px;
  }
  .upright .handle::after {
    top: 6px;
    right: 25%;
    bottom: auto;
    left: 25%;
    width: auto;
    height: 4px;
  }
  visual-cards-slider[held] .handle {
    filter: brightness(1.15);
  }
  visual-cards-slider[disabled] .track {
    opacity: 0.5;
  }

  /* In a slider's place, for a cover without a position */
  .actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }
  .actions.upright {
    flex-direction: column;
  }
  .pane .actions {
    position: absolute;
    inset: 0;
  }
  .sliders .actions {
    height: 180px;
  }
  .row .actions {
    flex: 1;
  }
  .row .actions button {
    flex: 1;
  }
  .actions button {
    width: 44px;
    height: 44px;
    margin: 0;
    padding: 0;
    border: none;
    border-radius: var(--ha-border-radius-lg, 12px);
    background: color-mix(
      in srgb,
      var(--disabled-color) 20%,
      var(--card-background-color)
    );
    color: var(--primary-text-color);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .actions button:focus-visible {
    outline: 2px solid var(--primary-color);
  }
  .actions svg {
    display: block;
    width: 24px;
    height: 24px;
    margin: auto;
    fill: currentColor;
  }

  /* The rows */
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
  }
  .row .foot {
    flex: 0 0 84px;
    align-items: flex-start;
  }
  /* Without the name, as wide in each row, so the sliders start together */
  .row .foot:not(:has(.name)) {
    flex-basis: 72px;
  }
  .row .name {
    padding: 2px 4px;
    text-align: start;
  }
  .row .value,
  .row .stop {
    height: 28px;
    line-height: 20px;
    padding-inline: 4px;
  }
  .row .stop {
    line-height: 28px;
    padding-inline: 10px;
  }
  .row .slider {
    flex: 1;
    min-width: 0;
  }

  /*
   * For a finger, 44 px for the name and for the stop button, one under the
   * other. The button's reaches past what's drawn, into the space around it.
   */
  @media (any-pointer: coarse) {
    .foot .name {
      box-sizing: border-box;
      height: 44px;
      margin-top: -4px;
      padding-block: 14px 10px;
    }
    .stop {
      position: relative;
      margin-top: 4px;
    }
    .stop::before {
      content: "";
      position: absolute;
      inset: -4px 0 -8px;
    }
    .row .name {
      margin-top: 0;
      padding-block: 18px 6px;
    }
    .door .name {
      margin-top: -6px;
    }
    .row .stop {
      margin-block: 6px 2px;
    }
    .row .stop::before {
      inset-block: -6px -10px;
    }
    .row .track {
      height: 44px;
    }
    .rows {
      container-type: inline-size;
    }
    /* Beside each other where there's room, so the rows stay low */
    @container (min-width: 320px) {
      .rows .foot {
        flex: 0 0 160px;
        flex-direction: row;
        align-items: center;
        gap: 4px;
      }
      .rows .foot:has(.name:only-child) {
        flex-basis: 84px;
      }
      .rows .name {
        flex: 0 0 84px;
        padding-block: 12px;
      }
      .rows .stop {
        margin-block: 0;
      }
      .no-stops .value {
        line-height: 28px;
      }
      .rows .stop::before {
        inset-block: -8px;
      }
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ball,
    .gauge {
      transition: none;
    }
  }
`;
