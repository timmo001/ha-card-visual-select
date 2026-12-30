import { describe, expect, it } from "vitest";
import { railSlats, slatTurn, venetianSlats } from "./geometry";

const box = { x: 0, y: 0, width: 100, height: 100 };

const venetian = (tilt: number) =>
  venetianSlats(tilt, box, {
    count: 4,
    thin: 2,
    lean: 10,
    closedLean: 5,
    fill: 0.9,
  })[0];

const heightOf = (tilt: number) => {
  const [topLeft, , , bottomLeft] = venetian(tilt).corners;

  return bottomLeft[1] - topLeft[1];
};

describe("slatTurn", () => {
  it("is level from 40 to 50 and closed at both ends", () => {
    expect([0, 20, 40, 50, 75, 100].map(slatTurn)).toEqual([
      -1, -0.5, 0, 0, 0.5, 1,
    ]);
  });

  it("stays closed past the ends", () => {
    expect([slatTurn(-5), slatTurn(120)]).toEqual([-1, 1]);
  });
});

describe("venetianSlats", () => {
  it("covers more of the window the further it's turned", () => {
    const heights = [40, 33, 22, 0].map(heightOf);

    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(new Set(heights).size).toBe(4);
  });

  it("puts the edge towards the room down at 0 and up at 100", () => {
    const down = venetian(0);
    const up = venetian(100);

    expect(down.front[0]).toEqual(down.corners[3]);
    expect(up.front[0]).toEqual(up.corners[0]);
  });
});

describe("railSlats", () => {
  const rail = (slide: number, tilt: number) =>
    railSlats(slide, tilt, box, { count: 5, thin: 2 });

  it("stacks at the left when slid open", () => {
    const last = rail(100, 50)[4];

    expect(last.center + last.width / 2).toBeLessThan(25);
  });

  it("spreads over the whole rail when slid across", () => {
    const slats = rail(0, 50);

    expect(slats[0].center).toBe(10);
    expect(slats[4].center).toBe(90);
  });

  it("is wide when turned flat, whichever way", () => {
    expect(rail(0, 0)[0].width).toBeCloseTo(rail(0, 100)[0].width);
    expect(rail(0, 0)[0].width).toBeGreaterThan(rail(0, 50)[0].width * 4);
  });
});
