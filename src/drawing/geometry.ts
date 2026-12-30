/**
 * Where each slat goes for a position. Everything the cards draw, large or
 * small, comes from here, so a picture of a setting looks like the blind.
 *
 * @module
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Point = [number, number];

export const clampPercent = (value: number) =>
  Math.min(100, Math.max(0, value));

/** Slats look level anywhere in here: motors seldom have it at exactly 50. */
const LEVEL_FROM = 40;
const LEVEL_TO = 50;

/**
 * How far slats are turned: 0 is open, -1 closed with the edge towards the
 * room down, 1 closed with it up.
 */
export const slatTurn = (position: number) => {
  const value = clampPercent(position);

  if (value < LEVEL_FROM) {
    return (value - LEVEL_FROM) / LEVEL_FROM;
  }

  if (value > LEVEL_TO) {
    return (value - LEVEL_TO) / (100 - LEVEL_TO);
  }

  return 0;
};

export interface VenetianSlat {
  /** The four corners, clockwise from the top left. */
  corners: [Point, Point, Point, Point];
  /** The edge towards the room. */
  front: [Point, Point];
}

export interface VenetianOptions {
  count: number;
  /** How tall a slat is when it's seen edge on. */
  thin: number;
  /** How far the slats lean to the side when part turned. */
  lean: number;
  /** And when closed, which tells closed up from closed down. */
  closedLean: number;
  /** How much of the space between two slats a closed one fills. */
  fill: number;
}

/** Level slats, seen a little from the left: they lean as they turn. */
export const venetianSlats = (
  tilt: number,
  box: Box,
  { count, thin, lean: mostLean, closedLean, fill }: VenetianOptions
): VenetianSlat[] => {
  const turn = slatTurn(tilt);
  const amount = Math.abs(turn);
  const pitch = box.height / count;
  // Quicker at first, so a slight turn is seen
  const height = thin + (pitch * fill - thin) * amount ** 0.8;

  const lean =
    (mostLean + (closedLean - mostLean) * amount ** 2) *
    Math.min(1, amount * 5);

  const up = turn > 0;
  const right = box.x + box.width;

  return Array.from({ length: count }, (_, index) => {
    const top = box.y + pitch * (index + 0.5) - height / 2;
    const bottom = top + height;

    const front = (y: number): [Point, Point] => [
      [box.x, y],
      [right - lean, y],
    ];

    const back = (y: number): [Point, Point] => [
      [box.x + lean, y],
      [right, y],
    ];

    const [topLeft, topRight] = up ? front(top) : back(top);
    const [bottomLeft, bottomRight] = up ? back(bottom) : front(bottom);

    return {
      corners: [topLeft, topRight, bottomRight, bottomLeft],
      front: up ? front(top) : front(bottom),
    };
  });
};

/** The share of the width the slats take when slid fully open. */
export const STACK = 0.18;

export interface RailSlat {
  center: number;
  width: number;
}

export interface RailOptions {
  count: number;
  thin: number;
  /** Leaves out slats closer than this, where a small picture would blur. */
  leastGap?: number;
}

/** Hanging slats on a rail. They stack at the left when slid open. */
export const railSlats = (
  slide: number,
  tilt: number,
  box: Box,
  { count, thin, leastGap }: RailOptions
): RailSlat[] => {
  const across = box.width / count;
  const stacked = across * STACK;
  const pitch = across + ((stacked - across) * clampPercent(slide)) / 100;
  const flat = Math.max(thin, Math.min(across * 0.86, pitch * 1.6));
  const width = thin + (flat - thin) * Math.abs(slatTurn(tilt)) ** 0.8;

  const slats: RailSlat[] = [];
  let last = -Infinity;

  for (let index = 0; index < count; index++) {
    const center = Math.max(box.x + width / 2, box.x + pitch * (index + 0.5));

    if (leastGap === undefined || center - last >= width + leastGap) {
      slats.push({ center, width });
      last = center;
    }
  }

  return slats;
};
