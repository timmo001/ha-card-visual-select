/**
 * What was asked for, kept on screen until Home Assistant catches up.
 *
 * @module
 */

const CONFIRM_WITHIN = 5_000;

/** Another tap this soon after a pick was still part of it. */
const PICK_REST = 1_000;

/** Motors can take this long to report anything at all. */
const FIRST_REPORT_WITHIN = 15_000;

/** And this long between two reports on the way. */
const NEXT_REPORT_WITHIN = 8_000;

/** Without a report for this long, a cover has stopped. */
const STILL_AFTER = 4_000;
export const CLOSE_ENOUGH = 2;

/** A picked option that Home Assistant hasn't confirmed yet. */
export class PendingPick {
  public option?: string;

  private _from?: string;

  private _last?: { option: string; ended: number };

  private _timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly _changed: () => void) {}

  public pick(option: string, from: string): void {
    this.clear();
    this.option = option;
    this._from = from;
    this._timer = setTimeout(() => this.clear(), CONFIRM_WITHIN);
    this._changed();
  }

  /** Whether a tap on this option is one too many: a double tap, say. */
  public isRepeat(option: string): boolean {
    return this.option === undefined
      ? this._last?.option === option &&
          performance.now() - this._last.ended < PICK_REST
      : this.option === option;
  }

  /** Any new state is the answer, whether it's the picked option or not. */
  public stateChanged(state: string): void {
    if (this.option !== undefined && state !== this._from) {
      this.clear();
    }
  }

  public clear(): void {
    clearTimeout(this._timer);

    if (this.option !== undefined) {
      this._last = { option: this.option, ended: performance.now() };
      this.option = undefined;
      this._changed();
    }
  }
}

/** A position a cover was asked to go to and hasn't settled at yet. */
export class PendingPosition {
  public value?: number;

  private _moved = false;

  private _reported?: number;

  private _timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly _changed: () => void) {}

  public ask(value: number, reported: number | undefined): void {
    this.clear();

    if (value === reported) {
      return;
    }

    this.value = value;
    this._reported = reported;
    this._moved = false;
    this._wait(FIRST_REPORT_WITHIN);
    this._changed();
  }

  public stateChanged(reported: number | undefined, moving: boolean): void {
    if (this.value === undefined) {
      return;
    }

    if (moving) {
      this._moved = true;
    }

    const arrived =
      reported !== undefined && Math.abs(reported - this.value) <= CLOSE_ENOUGH;

    if (!moving && (arrived || this._moved)) {
      this.clear();

      return;
    }

    if (reported !== this._reported) {
      this._reported = reported;
      this._wait(NEXT_REPORT_WITHIN);
    }
  }

  public clear(): void {
    clearTimeout(this._timer);

    if (this.value !== undefined) {
      this.value = undefined;
      this._changed();
    }
  }

  private _wait(time: number) {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.clear(), time);
  }
}

/**
 * Whether a cover is on its way, for those that never say so: a position that
 * just changed will likely change again.
 */
export class Motion {
  public active = false;

  private _timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly _changed: () => void) {}

  /** Something else asked it to move. */
  public expect(): void {
    this._for(FIRST_REPORT_WITHIN);
  }

  public positionChanged(): void {
    this._for(STILL_AFTER);
  }

  public clear(): void {
    clearTimeout(this._timer);

    if (this.active) {
      this.active = false;
      this._changed();
    }
  }

  private _for(time: number) {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.clear(), time);

    if (!this.active) {
      this.active = true;
      this._changed();
    }
  }
}
