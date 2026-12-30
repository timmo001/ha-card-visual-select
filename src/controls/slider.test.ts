// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./slider";
import type { VisualCardsSlider } from "./slider";

let slider: VisualCardsSlider;
let sent: number[];

const capture = vi.fn();

/** 100 px each way, so a pixel is a percent. */
const setUp = async (options: Partial<VisualCardsSlider> = {}) => {
  slider = document.createElement("visual-cards-slider");
  Object.assign(slider, { value: 20, label: "Left", ...options });
  slider.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  slider.setPointerCapture = capture;
  slider.hasPointerCapture = () => false;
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
      isPrimary: true,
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
  capture.mockClear();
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

describe("a press that isn't a drag of the first finger or the left button", () => {
  const drag = (init: PointerEventInit) => {
    pointer("pointerdown", 20, 50, init);
    pointer("pointermove", 60, 50, { ...init, button: -1 });
    pointer("pointerup", 60, 50, init);
  };

  it("sends nothing for a second finger", async () => {
    await setUp();
    drag({ pointerId: 2, isPrimary: false });

    expect(sent).toEqual([]);
  });

  it.each([1, 2])("sends nothing for button %i", async (button) => {
    await setUp();
    drag({ button });

    expect(sent).toEqual([]);
  });

  it("sends nothing for a disabled slider", async () => {
    await setUp({ disabled: true });
    drag({});

    expect(sent).toEqual([]);
  });
});

describe("a drag that's cut short", () => {
  it.each([
    { how: "is cancelled", cut: () => pointer("pointercancel", 60, 50) },
    {
      how: "loses its cover",
      cut: () => {
        slider.disabled = true;
      },
    },
    {
      how: "leaves the page",
      cut: () => {
        slider.remove();
      },
    },
  ])("sends nothing when it $how", async ({ cut }) => {
    await setUp();
    pointer("pointerdown", 20, 50);
    pointer("pointermove", 60, 50);
    cut();
    await slider.updateComplete;
    pointer("pointermove", 70, 50);
    pointer("pointerup", 70, 50);

    expect(sent).toEqual([]);
  });
});

describe("the arrow keys", () => {
  it("send nothing until Enter", async () => {
    await setUp();

    const press = (key: string) =>
      slider.dispatchEvent(new KeyboardEvent("keydown", { key }));

    press("ArrowRight");
    press("ArrowRight");

    expect(sent).toEqual([]);

    press("Enter");

    expect(sent).toEqual([22]);
  });
});

describe("leaving a slider with arrow keys unsent", () => {
  const arrows = async () => {
    await setUp();
    slider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    slider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends when the focus goes elsewhere on the page", async () => {
    await arrows();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    slider.dispatchEvent(new FocusEvent("blur"));
    await Promise.resolve();

    expect(sent).toEqual([22]);
  });

  it("sends nothing when the window or tab loses the focus", async () => {
    await arrows();
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    slider.dispatchEvent(new FocusEvent("blur"));
    window.dispatchEvent(new FocusEvent("blur"));
    await Promise.resolve();

    expect(sent).toEqual([]);

    // Back on the page, the value is gone, not waiting
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    slider.dispatchEvent(new FocusEvent("blur"));
    await Promise.resolve();
    slider.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

    expect(sent).toEqual([]);
  });

  it("sends nothing when the page is hidden, as on a locked phone", async () => {
    await arrows();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    slider.dispatchEvent(new FocusEvent("blur"));
    await Promise.resolve();

    expect(sent).toEqual([]);
  });

  it("drops a held drag when the page is hidden", async () => {
    await setUp();
    pointer("pointerdown", 20, 50);
    pointer("pointermove", 60, 50);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    pointer("pointerup", 60, 50);

    expect(sent).toEqual([]);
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

describe("a click", () => {
  it("leaves the keyboard to the page", async () => {
    await setUp();
    const mousedown = new MouseEvent("mousedown", { cancelable: true });
    slider.dispatchEvent(mousedown);

    expect(mousedown.defaultPrevented).toBe(true);
  });

  it("takes the keyboard back from a slider that Tab gave it to", async () => {
    await setUp();
    slider.focus();

    expect(document.activeElement).toBe(slider);

    slider.dispatchEvent(new MouseEvent("mousedown", { cancelable: true }));

    expect(document.activeElement).not.toBe(slider);
  });
});

describe("a press that ends unseen", () => {
  it("is followed until it ends, wherever that is", async () => {
    await setUp();
    pointer("pointerdown", 20, 50);

    expect(capture).toHaveBeenCalledWith(1);
  });

  it("sends nothing when the mouse comes back with no button held", async () => {
    await setUp({ relative: true });
    pointer("pointerdown", 20, 50);
    pointer("pointermove", 60, 50, { buttons: 0 });
    pointer("pointermove", 80, 50, { buttons: 0 });
    pointer("pointerup", 80, 50);

    expect(sent).toEqual([]);
  });

  it("sends nothing on the next click", async () => {
    await setUp({ relative: true });
    pointer("pointerdown", 20, 50);
    pointer("pointerdown", 67, 50);
    pointer("pointerup", 67, 50);

    expect(sent).toEqual([]);
  });

  it("sends nothing when the capture is lost", async () => {
    await setUp();
    pointer("pointerdown", 20, 50);
    pointer("pointermove", 60, 50);
    pointer("lostpointercapture", 60, 50);
    pointer("pointerup", 60, 50);

    expect(sent).toEqual([]);
  });

  it("goes on when it takes the capture from what's inside it", async () => {
    await setUp();
    const inside = document.createElement("div");
    slider.append(inside);
    pointer("pointerdown", 20, 50);
    pointer("pointermove", 60, 50);
    inside.dispatchEvent(
      new PointerEvent("lostpointercapture", { bubbles: true, pointerId: 1 })
    );
    pointer("pointerup", 60, 50);

    expect(sent).toEqual([60]);
  });
});

describe("Escape", () => {
  it("cancels a drag, wherever the focus is", async () => {
    await setUp();
    pointer("pointerdown", 20, 50);
    pointer("pointermove", 60, 50);
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    pointer("pointermove", 70, 50);
    pointer("pointerup", 70, 50);

    expect(sent).toEqual([]);
  });
});

describe.each([
  { axis: "y", x: 0, y: -40, name: "an upright slider" },
  { axis: "x", x: 40, y: 0, name: "a sideways slider" },
] as const)("$name, by touch", ({ axis, x, y }) => {
  const touch = { pointerType: "touch" };

  /** The knob, inside what the card draws. */
  const setUpKnob = async () => {
    await setUp({ axis });
    const track = document.createElement("div");
    const knob = document.createElement("div");
    knob.toggleAttribute("data-knob", true);
    track.append(knob);
    slider.append(track);
    vi.useFakeTimers();

    return { knob, track };
  };

  const swipe = (from: Element, wait: number, dx: number, dy: number) => {
    from.dispatchEvent(
      new PointerEvent("pointerdown", {
        ...touch,
        bubbles: true,
        pointerId: 1,
        isPrimary: true,
        buttons: 1,
        clientX: 50,
        clientY: 80,
      })
    );
    vi.advanceTimersByTime(wait);
    pointer("pointermove", 50 + dx / 2, 80 + dy / 2, touch);
    pointer("pointermove", 50 + dx, 80 + dy, touch);
    pointer("pointerup", 50 + dx, 80 + dy, touch);
  };

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([0, 300, 2_000])(
    "scrolls from beside the knob, %i ms after landing",
    async (wait) => {
      const { track } = await setUpKnob();
      swipe(track, wait, x, y);
      swipe(slider, wait, x, y);

      expect(sent).toEqual([]);
    }
  );

  it("drags from the knob, by as much as the finger moves", async () => {
    const { knob } = await setUpKnob();
    swipe(knob, 0, x, y);

    expect(sent).toEqual([60]);
  });

  it("sends nothing from a finger that stops a scroll", async () => {
    const { knob } = await setUpKnob();
    const page = document.createElement("div");
    document.body.append(page);
    page.append(slider);
    page.dispatchEvent(new Event("scroll"));
    swipe(knob, 0, x, y);

    expect(sent).toEqual([]);
  });

  it("sends nothing when the finger goes across", async () => {
    const { knob } = await setUpKnob();
    swipe(knob, 0, y || 10, x || 10);

    expect(sent).toEqual([]);
  });
});
