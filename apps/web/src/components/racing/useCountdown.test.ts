import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCountdown } from "./useCountdown";

describe("useCountdown", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts at the initial value and ticks down every second", () => {
    const { result } = renderHook(() => useCountdown(5));
    expect(result.current).toBe(5);

    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(4);

    act(() => vi.advanceTimersByTime(2000));
    expect(result.current).toBe(2);
  });

  it("stops at zero when not looping", () => {
    const { result } = renderHook(() => useCountdown(2));
    act(() => vi.advanceTimersByTime(10_000));
    expect(result.current).toBe(0);
  });

  it("restarts after zero when looping", () => {
    const { result } = renderHook(() => useCountdown(2, { loop: true }));
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current).toBe(0);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(2);
  });
});
