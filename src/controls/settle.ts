/**
 * What was asked for, kept on screen until Home Assistant catches up.
 *
 * @module
 */

const CONFIRM_WITHIN = 5_000;

/** The same thing asked again this soon was still part of the first. */
const PRESS_REST = 1_000;

/** Motors can take this long to report anything at all. */
const FIRST_REPORT_WITHIN = 15_000;

/** And this long between two reports on the way. */
const NEXT_REPORT_WITHIN = 8_000;

const CLOSE_ENOUGH = 2;

/** A picked option that Home Assistant hasn't confirmed yet. */
export class PendingPick {
  public option?: string;

  private _from?: string;

  private _last?: { option: string; at: number };

  private _timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly _changed: () => void) {}

  public pick(option: string, from: string): void {
    this.clear();
    this.option = option;
    this._from = from;
    this._timer = setTimeout(() => this.failed(option), CONFIRM_WITHIN);
    this.pressed(option);
    this._changed();
  }

  /** An option was picked, or its action was run. */
  public pressed(option: string): void {
    this._last = { option, at: performance.now() };
  }

  /** Whether a press on this option is one too many: a double tap, say. */
  public isRepeat(option: string): boolean {
    return (
      this.option === option ||
      (this._last?.option === option &&
        performance.now() - this._last.at < PRESS_REST)
    );
  }

  /** It can be picked again at once. */
  public failed(option: string): void {
    if (this.option === option) {
      this._last = undefined;
      this.clear();
    }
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
      this.option = undefined;
      this._changed();
    }
  }
}

/** A position a cover was asked to go to and hasn't settled at yet. */
export class PendingPosition {
  public value?: number;

  private _askedAt = 0;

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
    this._askedAt = performance.now();
    this._reported = reported;
    this._moved = false;
    this._wait(FIRST_REPORT_WITHIN);
    this._changed();
  }

  /**
   * Whether this was asked just now. Later on, something else may have sent the
   * cover elsewhere, and asking again brings it back.
   */
  public isRepeat(value: number): boolean {
    return (
      this.value === value && performance.now() - this._askedAt < PRESS_REST
    );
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
