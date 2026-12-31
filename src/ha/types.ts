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
  entities?: Record<string, RegistryEntry | undefined>;
  devices?: Record<string, { area_id?: string | null } | undefined>;
}

interface RegistryEntry {
  area_id?: string | null;
  device_id?: string | null;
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
  preview: boolean;
}

declare global {
  // Set by the build
  var __VERSION__: string;

  interface Window {
    customCards?: CustomCardEntry[];
  }
}

interface DashboardEvents {
  "config-changed": { config: LovelaceCardConfig };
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

export const configChanged = (
  target: HTMLElement,
  config: LovelaceCardConfig
) => fire(target, "config-changed", { config });

/**
 * Whether a card is a preview in the card picker. The picker doesn't say so,
 * and in Home Assistant 2025.6 the keyboard reaches the cards in it.
 */
export const inCardPicker = (card: HTMLElement) => {
  const root = card.getRootNode();

  return (
    root instanceof ShadowRoot && root.host.localName === "hui-card-picker"
  );
};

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
