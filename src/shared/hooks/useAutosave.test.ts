import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAutosave } from "./useAutosave";

beforeEach(() => vi.useFakeTimers());

afterEach(() => vi.useRealTimers());

describe("useAutosave", () => {
  it("saves once after the debounce, not on every keystroke", async () => {
    const save = vi.fn(async () => undefined);
    const { rerender } = renderHook(({ value }) => useAutosave({ value, save, delay: 1000 }), {
      initialProps: { value: { title: "F" } },
    });
    for (const title of ["Fr", "Fri", "Frid", "Frida"]) {
      rerender({ value: { title } });
      await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    }
    expect(save).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ title: "Frida" });
  });

  it("skips a no-op: the same content in a new object writes nothing", async () => {
    const save = vi.fn(async () => undefined);
    const { rerender, result } = renderHook(({ value }) => useAutosave({ value, save, delay: 10 }), {
      initialProps: { value: { title: "Same" } },
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("saved");
    rerender({ value: { title: "Same" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("ignores a late response from an older edit", async () => {
    let resolveFirst: (() => void) | undefined;
    const save = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(() => new Promise<void>((yes) => { resolveFirst = yes; }))
      .mockImplementationOnce(async () => undefined);
    const { rerender, result } = renderHook(({ value }) => useAutosave({ value, save, delay: 10 }), {
      initialProps: { value: { v: 1 } },
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(result.current.status).toBe("saving");
    rerender({ value: { v: 2 } });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    // The first save resolves late: it must not overwrite the newest result.
    await act(async () => { resolveFirst?.(); await Promise.resolve(); });
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("saved");
  });

  it("retries a rejected save with backoff, then reports the error", async () => {
    // Real timers here: the retry chain is the behavior under test, so let it
    // run with tiny delays instead of hand-advancing a fake clock.
    vi.useRealTimers();
    const save = vi.fn(async () => { throw new Error("offline"); });
    const { result } = renderHook(() => useAutosave({ value: { v: 1 }, save, delay: 5, retryDelay: 10, maxRetries: 3 }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toBe("offline");
  });

  it("does nothing while disabled", async () => {
    const save = vi.fn(async () => undefined);
    renderHook(() => useAutosave({ value: { v: 1 }, save, delay: 10, enabled: false }));
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(save).not.toHaveBeenCalled();
  });
});
