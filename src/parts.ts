/**
 * The parts of a blind system, and how each one's cover entity is read and
 * moved.
 *
 * @module
 */
import type { HassEntity } from "home-assistant-js-websocket";
import type { HomeAssistant } from "./ha/types";

export type PartKind = "tilt" | "slide";

export type Slats = "horizontal" | "vertical";

export interface PartConfig {
  entity: string;
  name?: string;
  kind: PartKind;
}

const SET_TILT_POSITION = 128;

/** A motor that turns slats can still report a plain position. */
const usesTilt = (part: PartConfig, stateObj: HassEntity) =>
  part.kind === "tilt" &&
  ((stateObj.attributes.supported_features ?? 0) & SET_TILT_POSITION) !== 0;

export const isAvailable = (
  stateObj: HassEntity | undefined
): stateObj is HassEntity =>
  stateObj !== undefined &&
  stateObj.state !== "unavailable" &&
  stateObj.state !== "unknown";

export const isMoving = (stateObj: HassEntity | undefined) =>
  stateObj?.state === "opening" || stateObj?.state === "closing";

export const partPosition = (
  part: PartConfig,
  stateObj: HassEntity | undefined
): number | undefined => {
  if (!isAvailable(stateObj)) {
    return undefined;
  }

  const value: number | null | undefined = usesTilt(part, stateObj)
    ? stateObj.attributes.current_tilt_position
    : stateObj.attributes.current_position;

  return value === undefined || value === null ? undefined : Math.round(value);
};

export const setPartPosition = (
  hass: HomeAssistant,
  part: PartConfig,
  value: number
) => {
  const stateObj = hass.states[part.entity];
  const target = { entity_id: part.entity };

  return stateObj && usesTilt(part, stateObj)
    ? hass.callService(
        "cover",
        "set_cover_tilt_position",
        { tilt_position: value },
        target
      )
    : hass.callService(
        "cover",
        "set_cover_position",
        { position: value },
        target
      );
};

export const stopPart = (hass: HomeAssistant, part: PartConfig) => {
  const stateObj = hass.states[part.entity];

  return hass.callService(
    "cover",
    stateObj && usesTilt(part, stateObj) ? "stop_cover_tilt" : "stop_cover",
    {},
    { entity_id: part.entity }
  );
};
