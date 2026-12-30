// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./slider";
import type { VisualCardsSlider } from "./slider";

let slider: VisualCardsSlider;
let sent: number[];

/** 100 px each way, so a pixel is a percent. */
const setUp = async (options: Partial<VisualCardsSlider> = {}) => {
  slider = document.createElement("visual-cards-slider");
  Object.assign(slider, { value: 20, label: "Left", ...options });
  slider.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  slider.setPointerCapture = vi.fn();
  slider.addEventListener("value-changed", (ev) => {
    if (ev instanceof CustomEvent) {
      sent.push(ev.detail.value);
    }
  });
  document.body.append(slider);
  await slider.updateComplete;
};

const pointer = (
  type: string,
  x: number,
  y: number,
  init: PointerEventInit = {}
) =>
  slider.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      pointerId: 1,
      pointerType: "mouse",
      button: type === "pointermove" ? -1 : 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX: x,
      clientY: y,
      ...init,
    })
  );

beforeEach(() => {
  sent = [];
});

afterEach(() => {
  slider.remove();
});

describe("a drag", () => {
  it("sends once, when it's let go", async () => {
    await setUp();
    pointer("pointerdown", 20, 50);
    pointer("pointermove", 40, 50);
    pointer("pointermove", 60, 50);

    expect(sent).toEqual([]);

    pointer("pointerup", 60, 50);

    expect(sent).toEqual([60]);
  });
});

describe("a tap", () => {
  it.each(["mouse", "touch", "pen"])(
    "sends nothing by %s, either way up",
    async (pointerType) => {
      for (const axis of ["x", "y"] as const) {
        await setUp({ axis });
        pointer("pointerdown", 70, 30, { pointerType });
        pointer("pointermove", 72, 31, { pointerType });
        pointer("pointerup", 72, 31, { pointerType });
        slider.remove();
      }

      expect(sent).toEqual([]);
    }
  );
});
