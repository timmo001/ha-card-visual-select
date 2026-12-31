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

export type StackSide = "left" | "right";

export interface PartConfig {
  entity: string;
  name?: string;
  kind: PartKind;
  /**
   * For a motor fitted the other way round. Only this module knows: everything
   * else, the pictures too, counts in where the blind is, not the motor.
   */
  invert?: boolean;
}

export type CoverAction = "open" | "stop" | "close";

/** The bits of a cover's `supported_features`. */
const PLAIN = { open: 1, close: 2, set: 4, stop: 8 };
const TILT = { open: 16, close: 32, stop: 64, set: 128 };
const ANY_TILT = 240;
const ANY_MOVE = 7;

const OTHER_WAY = { open: "close", stop: "stop", close: "open" } as const;

const OTHER_STATE = new Map([
  ["open", "closed"],
  ["closed", "open"],
  ["opening", "closing"],
  ["closing", "opening"],
]);

/** The same both ways: from the motor to the blind, and back. */
const turned = ({ invert }: PartConfig, position: number) =>
  invert === true ? 100 - position : position;

const motorAction = ({ invert }: PartConfig, action: CoverAction) =>
  invert === true ? OTHER_WAY[action] : action;

const supports = (stateObj: HassEntity, bits: number) =>
  ((stateObj.attributes.supported_features ?? 0) & bits) !== 0;

export const turnsSlats = (stateObj: HassEntity) =>
  supports(stateObj, ANY_TILT);

/** A motor that turns slats can still be a plain cover. */
const usesTilt = (part: PartConfig, stateObj: HassEntity) =>
  part.kind === "tilt" && turnsSlats(stateObj);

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

  return value !== undefined && value !== null && Number.isFinite(value)
    ? turned(part, Math.round(value))
    : undefined;
};

/**
 * The state as the blind has it. Where a cover also goes up and down, that's
 * what its state is about, not the slats.
 */
export const partState = (part: PartConfig, stateObj: HassEntity): string =>
  part.invert === true &&
  !(usesTilt(part, stateObj) && supports(stateObj, ANY_MOVE))
    ? (OTHER_STATE.get(stateObj.state) ?? stateObj.state)
    : stateObj.state;

export const setPartPosition = (
  hass: HomeAssistant,
  part: PartConfig,
  value: number
) => {
  const stateObj = hass.states[part.entity];
  const target = { entity_id: part.entity };
  const position = turned(part, value);

  return stateObj && usesTilt(part, stateObj)
    ? hass.callService(
        "cover",
        "set_cover_tilt_position",
        { tilt_position: position },
        target
      )
    : hass.callService("cover", "set_cover_position", { position }, target);
};

/**
 * What a cover that can't be put at a position can still do, or undefined for
 * one that can. An unknown state counts too: some covers never know theirs.
 */
export const partActions = (
  part: PartConfig,
  stateObj: HassEntity | undefined
): CoverAction[] | undefined => {
  if (!stateObj || stateObj.state === "unavailable") {
    return undefined;
  }

  const bits = usesTilt(part, stateObj) ? TILT : PLAIN;

  if (
    partPosition(part, stateObj) !== undefined &&
    supports(stateObj, bits.set)
  ) {
    return undefined;
  }

  return (["open", "stop", "close"] as const).filter((action) =>
    supports(stateObj, bits[motorAction(part, action)])
  );
};

export const canStop = (part: PartConfig, stateObj: HassEntity | undefined) =>
  isAvailable(stateObj) &&
  supports(stateObj, (usesTilt(part, stateObj) ? TILT : PLAIN).stop);

export const runPart = (
  hass: HomeAssistant,
  part: PartConfig,
  action: CoverAction
) => {
  const stateObj = hass.states[part.entity];
  const tilt = stateObj && usesTilt(part, stateObj) ? "_tilt" : "";

  return hass.callService(
    "cover",
    `${motorAction(part, action)}_cover${tilt}`,
    {},
    { entity_id: part.entity }
  );
};
