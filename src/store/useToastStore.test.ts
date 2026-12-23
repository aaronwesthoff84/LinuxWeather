import { afterEach, describe, expect, it, vi } from "vitest";
import { useToastStore } from "./useToastStore";

describe("useToastStore", () => {
  afterEach(() => {
    useToastStore.getState().clearToasts();
    vi.useRealTimers();
  });

  it("adds, dismisses, and clears toasts", () => {
    const id = useToastStore.getState().showToast({ message: "Saved", tone: "success" });
    expect(useToastStore.getState().toasts).toHaveLength(1);
    expect(useToastStore.getState().toasts[0]?.message).toBe("Saved");

    useToastStore.getState().dismissToast(id);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it("auto-dismisses after durationMs", () => {
    vi.useFakeTimers();
    useToastStore.getState().showToast({ message: "Auto", durationMs: 2000 });
    expect(useToastStore.getState().toasts).toHaveLength(1);
    vi.advanceTimersByTime(2000);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
