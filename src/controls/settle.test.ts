import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PendingPick, PendingPosition } from "./settle";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PendingPick", () => {
  it("goes back when the option isn't confirmed", () => {
    const changed = vi.fn();
    const pending = new PendingPick(changed);
    pending.pick("Two", "One");
    pending.stateChanged("One");

    expect(pending.option).toBe("Two");

    vi.advanceTimersByTime(5_000);

    expect(pending.option).toBeUndefined();
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("gives way to whatever the entity changes to", () => {
    const pending = new PendingPick(vi.fn());
    pending.pick("Two", "One");
    pending.stateChanged("Three");

    expect(pending.option).toBeUndefined();
  });
});

describe("PendingPosition", () => {
  it("holds what was asked for until a cover that never says it moves arrives", () => {
    const pending = new PendingPosition(vi.fn());
    pending.ask(40, 100);
    vi.advanceTimersByTime(10_000);
    pending.stateChanged(80, false);
    vi.advanceTimersByTime(7_000);
    pending.stateChanged(60, false);

    expect(pending.value).toBe(40);

    pending.stateChanged(41, false);

    expect(pending.value).toBeUndefined();
  });

  it("ends when a cover stops short", () => {
    const pending = new PendingPosition(vi.fn());
    pending.ask(0, 100);
    pending.stateChanged(70, true);

    expect(pending.value).toBe(0);

    pending.stateChanged(70, false);

    expect(pending.value).toBeUndefined();
  });

  it("gives up when nothing is ever reported", () => {
    const pending = new PendingPosition(vi.fn());
    pending.ask(40, 100);
    vi.advanceTimersByTime(15_000);

    expect(pending.value).toBeUndefined();
  });
});
