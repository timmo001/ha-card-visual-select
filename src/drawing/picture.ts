/**
 * The small picture of a setting, in one colour. It has to read at about 40
 * pixels, so it has few slats and thick ones.
 *
 * @module
 */
import { svg, type SVGTemplateResult } from "lit";
import type { PartConfig, Slats, StackSide } from "../parts";
import { railSlats, venetianSlats, type Box, type Point } from "./geometry";

const WIDTH = 56;
const HEIGHT = 44;
const RAIL = 5;
const TOP = RAIL + 3;

/** Blinds set this close to each other are drawn as one. */
const ALIKE = 8;

const toPoints = (points: Point[]) =>
  points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

const rail = (x: number, width: number) =>
  svg`<rect x=${x} y="0" width=${width} height=${RAIL} rx=${RAIL / 2}></rect>`;

const venetian = (tilt: number, x: number, width: number, lean: number) => svg`
  ${rail(x, width)}
  ${venetianSlats(
    tilt,
    { x: x + 1, y: TOP, width: width - 2, height: HEIGHT - TOP },
    { count: 3, thin: 2, lean, closedLean: lean * 0.5, fill: 0.86 }
  ).map(({ corners }) => svg`<polygon points=${toPoints(corners)}></polygon>`)}
`;

const arrow = (from: number, to: number) => {
  const y = TOP + (HEIGHT - TOP) / 2;

  return svg`<path
    class="arrow"
    d=${`M${to} ${y} H${from + 1} M${from + 6} ${y - 6} L${from} ${y} L${from + 6} ${y + 6}`}
  ></path>`;
};

const hanging = (slide: number, tilt: number) => {
  const box: Box = { x: 0, y: TOP, width: WIDTH, height: HEIGHT - TOP };

  const slats = railSlats(slide, tilt, box, {
    count: 5,
    thin: 3,
    leastGap: 1.2,
  });

  const last = slats[slats.length - 1];
  const edge = last.center + last.width / 2;

  return svg`
    ${rail(0, WIDTH)}
    ${slats.map(
      ({ center, width }) =>
        svg`<rect x=${center - width / 2} y=${TOP} width=${width} height=${box.height} rx="1.2"></rect>`
    )}
    ${slide >= 50 ? arrow(edge + 6, WIDTH - 2) : ""}
  `;
};

const average = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** What the blinds look like with each part at the position given for it. */
export const settingPicture = (
  positions: Record<string, number>,
  parts: PartConfig[],
  slats: Slats,
  stackSide: StackSide = "left"
): SVGTemplateResult => {
  const valuesOf = (kind: PartConfig["kind"]) =>
    parts.flatMap((part) =>
      part.kind === kind && part.entity in positions
        ? [positions[part.entity]]
        : []
    );

  const tilts = valuesOf("tilt");
  const slides = valuesOf("slide");

  let drawing;

  if (slats === "vertical") {
    drawing = hanging(
      slides.length ? average(slides) : 0,
      tilts.length ? average(tilts) : 50
    );

    if (stackSide === "right") {
      drawing = svg`<g transform="matrix(-1 0 0 1 ${WIDTH} 0)">${drawing}</g>`;
    }
  } else if (
    tilts.length < 2 ||
    Math.max(...tilts) - Math.min(...tilts) <= ALIKE
  ) {
    drawing = venetian(tilts.length ? average(tilts) : 50, 0, WIDTH, 11);
  } else {
    const gap = 3;
    const width = (WIDTH - gap * (tilts.length - 1)) / tilts.length;
    drawing = tilts.map((tilt, index) =>
      venetian(tilt, index * (width + gap), width, 5)
    );
  }

  return svg`<svg
    class="picture"
    viewBox="0 0 ${WIDTH} ${HEIGHT}"
    aria-hidden="true"
  >${drawing}</svg>`;
};
