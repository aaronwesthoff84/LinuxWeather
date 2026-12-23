import { create } from "zustand";

export type ToastTone = "info" | "success" | "warning" | "error";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  durationMs: number;
  action?: ToastAction;
}

interface ToastState {
  toasts: ToastItem[];
  showToast: (opts: {
    message: string;
    tone?: ToastTone;
    durationMs?: number;
    action?: ToastAction;
  }) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

const DEFAULT_DURATION_MS = 4500;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let counter = 0;

function clearTimer(id: string): void {
  const t = timers.get(id);
  if (t !== undefined) {
    clearTimeout(t);
    timers.delete(id);
  }
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],

  showToast: ({ message, tone = "info", durationMs = DEFAULT_DURATION_MS, action }) => {
    const id = `toast-${++counter}`;
    const item: ToastItem = { id, message, tone, durationMs, action };
    set((s) => ({ toasts: [...s.toasts.slice(-3), item] }));
    if (durationMs > 0) {
      const timer = setTimeout(() => {
        timers.delete(id);
        get().dismissToast(id);
      }, durationMs);
      timers.set(id, timer);
    }
    return id;
  },

  dismissToast: (id) => {
    clearTimer(id);
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  clearToasts: () => {
    for (const t of timers.values()) clearTimeout(t);
    timers.clear();
    set({ toasts: [] });
  },
}));
