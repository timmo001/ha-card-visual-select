/**
 * The window itself: one blind in its frame, moving to where it's told. The
 * colours are those of the more-info dialog's cover drawing.
 *
 * @module
 */
import { css, html, LitElement, nothing, svg, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { Slats, StackSide } from "../parts";
import { railSlats, venetianSlats, type Point } from "./geometry";

const HEADRAIL = 9;
const LEAST = 2 * HEADRAIL;
const VENETIAN_PITCH = 13;
const HANGING_PITCH = 17;

/** How much of the way is left after a second is about e^-SPEED. */
const SPEED = 7;

const toPoints = (points: Point[]) =>
  points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

@customElement("visual-cards-window")
export class VisualCardsWindow extends LitElement {
  @property() public slats: Slats = "horizontal";

  @property({ attribute: false }) public stackSide: StackSide = "left";

  @property({ type: Number }) public tilt = 50;

  @property({ type: Number }) public slide = 0;

  @property({ type: Boolean }) public dark = false;

  @state() private _size?: { width: number; height: number };

  private _shown?: { tilt: number; slide: number };

  private _frame?: number;

  private _lastFrame = 0;

  private _resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    this._size = { width, height };
  });

  public override connectedCallback(): void {
    super.connectedCallback();
    this._resize.observe(this);
    this.requestUpdate();
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize.disconnect();

    if (this._frame !== undefined) {
      cancelAnimationFrame(this._frame);
      this._frame = undefined;
    }
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (!this._shown || reducedMotion.matches) {
      this._shown = { tilt: this.tilt, slide: this.slide };
    } else if (changed.has("tilt") || changed.has("slide")) {
      this._animate();
    }
  }

  private _animate() {
    if (this._frame === undefined && this.isConnected) {
      this._lastFrame = performance.now();
      this._frame = requestAnimationFrame(this._tick);
    }
  }

  private _tick = (time: number) => {
    this._frame = undefined;

    if (!this._shown) {
      return;
    }

    const passed = Math.min(0.1, Math.max(0, time - this._lastFrame) / 1000);
    const share = 1 - Math.exp(-SPEED * passed);
    this._lastFrame = time;

    const next = (shown: number, goal: number) =>
      Math.abs(goal - shown) < 0.1 ? goal : shown + (goal - shown) * share;

    this._shown = {
      tilt: next(this._shown.tilt, this.tilt),
      slide: next(this._shown.slide, this.slide),
    };
    this.requestUpdate();

    if (this._shown.tilt !== this.tilt || this._shown.slide !== this.slide) {
      this._frame = requestAnimationFrame(this._tick);
    }
  };

  protected override render() {
    if (!this._size || !this._shown) {
      return html``;
    }

    const { width, height } = this._size;

    // Hidden, it has no size, and in less than this no slat fits
    if (width < LEAST || height < LEAST) {
      return html``;
    }

    return html`<svg
      class=${this.dark ? "dark" : ""}
      width=${width}
      height=${height}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop class="sky-top" offset="0"></stop>
          <stop class="sky-bottom" offset="1"></stop>
        </linearGradient>
      </defs>
      <rect width=${width} height=${height} fill="url(#sky)"></rect>
      ${
        this.slats === "horizontal"
          ? this._venetian(width, height, this._shown.tilt)
          : this._hanging(width, height, this._shown)
      }
      <rect class="headrail" width=${width} height=${HEADRAIL}></rect>
      <rect class="shade" y=${HEADRAIL} width=${width} height="1.5"></rect>
    </svg>`;
  }

  private _venetian(width: number, height: number, tilt: number) {
    const box = {
      x: 3,
      y: HEADRAIL + 2,
      width: width - 6,
      height: height - HEADRAIL - 4,
    };

    const slats = venetianSlats(tilt, box, {
      count: Math.max(3, Math.round(box.height / VENETIAN_PITCH)),
      thin: 2,
      lean: Math.min(14, width * 0.12),
      closedLean: 1.5,
      fill: 1,
    });

    return svg`
      ${slats.map(
        ({ corners, front: [from, to] }) => svg`
          <polygon class="slat" points=${toPoints(corners)}></polygon>
          <line class="edge" x1=${from[0]} y1=${from[1]} x2=${to[0]} y2=${to[1]}></line>
        `
      )}
      ${[0.22, 0.78].map(
        (share) =>
          svg`<rect class="cord" x=${width * share} y=${HEADRAIL} width="1.2" height=${box.height}></rect>`
      )}
    `;
  }

  private _hanging(
    width: number,
    height: number,
    { tilt, slide }: { tilt: number; slide: number }
  ) {
    const top = HEADRAIL + 1;

    const slats = railSlats(
      slide,
      tilt,
      { x: 3, y: top, width: width - 6, height: height - top - 4 },
      { count: Math.max(8, Math.round(width / HANGING_PITCH)), thin: 2.6 }
    );

    return svg`<g
      transform=${this.stackSide === "right" ? `matrix(-1 0 0 1 ${width} 0)` : nothing}
    >
      ${slats.map(
        ({ center, width: slat }) => svg`
          <rect class="slat outlined" x=${center - slat / 2} y=${top} width=${slat} height=${height - top - 4}></rect>
        `
      )}
    </g>`;
  }

  static override styles = css`
    :host {
      display: block;
      overflow: hidden;
    }
    svg {
      display: block;
      --sky-top: #9ed3f6;
      --sky-bottom: #3f97e6;
      --slat: #ececec;
      --slat-edge: #a9adb2;
      --rail: #f7f7f7;
    }
    svg.dark {
      --sky-top: #1a2140;
      --sky-bottom: #2c5490;
      --slat: #6a717b;
      --slat-edge: #a3acb7;
      --rail: #79818b;
    }
    .sky-top {
      stop-color: var(--sky-top);
    }
    .sky-bottom {
      stop-color: var(--sky-bottom);
    }
    .headrail {
      fill: var(--rail);
    }
    .shade {
      fill: rgba(0, 0, 0, 0.2);
    }
    .slat {
      fill: var(--slat);
    }
    .slat.outlined {
      stroke: var(--slat-edge);
      stroke-width: 0.8;
    }
    .edge {
      stroke: var(--slat-edge);
      stroke-width: 1.2;
    }
    .cord {
      fill: var(--slat-edge);
      opacity: 0.7;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "visual-cards-window": VisualCardsWindow;
  }
}
