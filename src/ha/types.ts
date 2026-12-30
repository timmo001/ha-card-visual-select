/**
 * The parts of the frontend's `hass` object and dashboard APIs these cards
 * use. The frontend publishes no types for custom cards, so these keep to
 * what is read.
 *
 * @module
 */
import type {
  HassEntities,
  HassEntity,
  HassServiceTarget,
} from "home-assistant-js-websocket";

export interface HomeAssistant {
  states: HassEntities;
  callService(
    domain: string,
    service: string,
    serviceData?: Record<string, string | number>,
    target?: HassServiceTarget
  ): Promise<object>;
  formatEntityState(stateObj: HassEntity, state?: string): string;
  themes?: { darkMode?: boolean };
}

export interface LovelaceCardConfig {
  type: string;
}

export interface LovelaceGridOptions {
  columns?: number | "full";
  rows?: number | "auto";
  min_columns?: number;
}

/** A dashboard action, handed to the dashboard as it was written. */
export interface ActionConfig {
  action: string;
}

export interface CustomCardEntry {
  type: string;
  name: string;
  description: string;
}

declare global {
  // Set by the build
  var __VERSION__: string;

  interface Window {
    customCards?: CustomCardEntry[];
  }
}

interface DashboardEvents {
  "hass-more-info": { entityId: string };
  "hass-action": {
    config: { entity: string; tap_action: ActionConfig };
    action: "tap";
  };
}

const fire = <Type extends keyof DashboardEvents>(
  target: HTMLElement,
  type: Type,
  detail: DashboardEvents[Type]
) =>
  target.dispatchEvent(
    new CustomEvent(type, { bubbles: true, composed: true, detail })
  );

export const openMoreInfo = (target: HTMLElement, entityId: string) =>
  fire(target, "hass-more-info", { entityId });

/** Lets the dashboard run an action, with its own confirmation and errors. */
export const runAction = (
  target: HTMLElement,
  entity: string,
  action: ActionConfig
) =>
  fire(target, "hass-action", {
    config: { entity, tap_action: action },
    action: "tap",
  });
