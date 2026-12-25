// ── Central client state with persistent storage (localStorage). ──

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { City, NormalizedWeather } from "../data/types";
import { DEFAULT_SETTINGS, type Settings } from "../services/settingsService";
import { getWeather } from "../services/weatherService";
import { getActiveAlerts, type WeatherAlert } from "../services/alertService";
import { notifyWeatherAlerts } from "../services/notificationService";
import { getAirQuality, type AirQuality } from "../services/airQualityService";
import { createSafeStorage, trimWeatherForCache } from "../services/cacheService";
import { isAbortError } from "../data/fetchWithTimeout";

// In-flight request tracking (module-level so it is never persisted).
const weatherControllers = new Map<string, AbortController>();
const weatherSeq = new Map<string, number>();
const alertControllers = new Map<string, AbortController>();
const alertSeq = new Map<string, number>();
const aqControllers = new Map<string, AbortController>();
const aqSeq = new Map<string, number>();
const pendingRetryIds = new Set<string>();

function abortCityRequests(id: string): void {
  weatherControllers.get(id)?.abort();
  weatherControllers.delete(id);
  alertControllers.get(id)?.abort();
  alertControllers.delete(id);
  aqControllers.get(id)?.abort();
  aqControllers.delete(id);
}

function abortAllRequests(): void {
  for (const c of weatherControllers.values()) c.abort();
  weatherControllers.clear();
  for (const c of alertControllers.values()) c.abort();
  alertControllers.clear();
  for (const c of aqControllers.values()) c.abort();
  aqControllers.clear();
}

export interface WeatherEntry {
  status: "idle" | "loading" | "ready" | "error";
  data?: NormalizedWeather;
  error?: string;
  lastUpdated?: number;
  stale?: boolean;
}

interface AppState {
  cities: City[];
  selectedId: string | null;
  settings: Settings;
  hasOnboarded: boolean;
  weatherByCity: Record<string, WeatherEntry>;
  alertsByCity: Record<string, WeatherAlert[]>;
  airQualityByCity: Record<string, AirQuality | null>;
  notifiedAlertIds: string[];

  addCity: (city: City) => void;
  removeCity: (id: string) => void;
  renameCity: (id: string, customName: string) => void;
  toggleFavoriteCity: (id: string) => void;
  moveCity: (id: string, direction: "up" | "down") => void;
  restoreCity: (
    city: City,
    index: number,
    weatherEntry?: WeatherEntry,
    alerts?: WeatherAlert[]
  ) => void;
  selectCity: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  markOnboarded: () => void;
  loadWeather: (id: string, force?: boolean) => Promise<void>;
  loadAlerts: (id: string) => Promise<void>;
  loadAirQuality: (id: string) => Promise<void>;
  refreshAll: (force?: boolean) => Promise<void>;
  flushPendingRetries: () => Promise<void>;
  resetAll: () => void;
}

const STORAGE_KEY = "linux-weather-state-v1";

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      cities: [],
      selectedId: null,
      settings: DEFAULT_SETTINGS,
      hasOnboarded: false,
      weatherByCity: {},
      alertsByCity: {},
      airQualityByCity: {},
      notifiedAlertIds: [],

      addCity: (city) => {
        const existing = get().cities.find(
          (c) =>
            c.id === city.id ||
            (Math.abs(c.latitude - city.latitude) < 0.05 &&
              Math.abs(c.longitude - city.longitude) < 0.05)
        );
        if (existing) {
          set({ selectedId: existing.id });
          void get().loadWeather(existing.id, true);
          return;
        }
        set((s) => ({ cities: [...s.cities, city], selectedId: city.id }));
        void get().loadWeather(city.id, true);
      },

      renameCity: (id, customName) =>
        set((s) => ({
          cities: s.cities.map((c) =>
            c.id === id
              ? { ...c, customName: customName.trim() || undefined }
              : c
          ),
        })),

      toggleFavoriteCity: (id) =>
        set((s) => {
          const updated = s.cities.map((c) =>
            c.id === id ? { ...c, favorite: !c.favorite } : c
          );
          const sorted = [
            ...updated.filter((c) => c.favorite),
            ...updated.filter((c) => !c.favorite),
          ];
          return { cities: sorted };
        }),

      moveCity: (id, direction) =>
        set((s) => {
          const idx = s.cities.findIndex((c) => c.id === id);
          if (idx === -1) return s;
          const targetIdx = direction === "up" ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= s.cities.length) return s;
          const next = [...s.cities];
          const [item] = next.splice(idx, 1);
          if (!item) return s;
          next.splice(targetIdx, 0, item);
          return { cities: next };
        }),

      removeCity: (id) => {
        abortCityRequests(id);
        set((s) => {
          const cities = s.cities.filter((c) => c.id !== id);
          const selectedId =
            s.selectedId === id ? cities[0]?.id ?? null : s.selectedId;
          const weatherByCity = { ...s.weatherByCity };
          delete weatherByCity[id];
          const alertsByCity = { ...s.alertsByCity };
          delete alertsByCity[id];
          const airQualityByCity = { ...s.airQualityByCity };
          delete airQualityByCity[id];
          return { cities, selectedId, weatherByCity, alertsByCity, airQualityByCity };
        });
      },

      restoreCity: (city, index, weatherEntry, alerts) =>
        set((s) => {
          if (s.cities.some((c) => c.id === city.id)) return s;
          const cities = [...s.cities];
          const clamped = Math.max(0, Math.min(index, cities.length));
          cities.splice(clamped, 0, city);
          const weatherByCity = weatherEntry
            ? { ...s.weatherByCity, [city.id]: weatherEntry }
            : s.weatherByCity;
          const alertsByCity = alerts
            ? { ...s.alertsByCity, [city.id]: alerts }
            : s.alertsByCity;
          return {
            cities,
            selectedId: s.selectedId ?? city.id,
            weatherByCity,
            alertsByCity,
          };
        }),

      selectCity: (id) => {
        set({ selectedId: id });
        const entry = get().weatherByCity[id];
        if (!entry || entry.status === "idle" || entry.status === "error") {
          void get().loadWeather(id);
        } else {
          void get().loadAlerts(id);
          if (get().airQualityByCity[id] == null) {
            void get().loadAirQuality(id);
          }
        }
      },

      updateSettings: (patch) => {
        const prev = get().settings;
        const next = { ...prev, ...patch };
        set({ settings: next });
        // If showAlerts changed to true, load alerts for selected city
        if (patch.showAlerts === true && get().selectedId) {
          void get().loadAlerts(get().selectedId!);
        }
      },

      markOnboarded: () => set({ hasOnboarded: true }),

      loadAlerts: async (id) => {
        const city = get().cities.find((c) => c.id === id);
        if (!city || !get().settings.showAlerts) return;

        alertControllers.get(id)?.abort();
        const controller = new AbortController();
        alertControllers.set(id, controller);
        const seq = (alertSeq.get(id) ?? 0) + 1;
        alertSeq.set(id, seq);

        try {
          const alerts = await getActiveAlerts(
            city.latitude,
            city.longitude,
            controller.signal
          );
          if (
            controller.signal.aborted ||
            alertSeq.get(id) !== seq ||
            !get().cities.some((c) => c.id === id)
          ) {
            return;
          }
          set((s) => ({
            alertsByCity: { ...s.alertsByCity, [id]: alerts },
          }));
          const settings = get().settings;
          if (settings.showAlerts && settings.enableNotifications) {
            const newly = await notifyWeatherAlerts(
              city.customName ?? city.name,
              alerts,
              get().notifiedAlertIds,
              true
            );
            if (newly.length > 0) {
              set((s) => ({
                notifiedAlertIds: [...s.notifiedAlertIds, ...newly].slice(-100),
              }));
            }
          }
        } catch (err) {
          if (isAbortError(err)) return;
          // Silent fallback
        } finally {
          if (alertControllers.get(id) === controller) {
            alertControllers.delete(id);
          }
        }
      },

      loadAirQuality: async (id) => {
        const city = get().cities.find((c) => c.id === id);
        if (!city) return;

        if (aqControllers.has(id)) return;
        const controller = new AbortController();
        aqControllers.set(id, controller);
        const seq = (aqSeq.get(id) ?? 0) + 1;
        aqSeq.set(id, seq);

        try {
          const aq = await getAirQuality(
            city.latitude,
            city.longitude,
            controller.signal
          );
          if (
            controller.signal.aborted ||
            aqSeq.get(id) !== seq ||
            !get().cities.some((c) => c.id === id)
          ) {
            return;
          }
          set((s) => ({
            airQualityByCity: { ...s.airQualityByCity, [id]: aq },
          }));
        } catch (err) {
          if (isAbortError(err)) return;
          if (aqSeq.get(id) === seq && get().cities.some((c) => c.id === id)) {
            set((s) => ({
              airQualityByCity: { ...s.airQualityByCity, [id]: s.airQualityByCity[id] ?? null },
            }));
          }
        } finally {
          if (aqControllers.get(id) === controller) {
            aqControllers.delete(id);
          }
        }
      },

      loadWeather: async (id, force = false) => {
        const city = get().cities.find((c) => c.id === id);
        if (!city) return;

        void get().loadAirQuality(id);
        const currentEntry = get().weatherByCity[id];
        const now = Date.now();

        // If not forcing, and we have ready data fetched within the last 2 minutes, skip
        if (
          !force &&
          currentEntry?.status === "ready" &&
          currentEntry.lastUpdated &&
          now - currentEntry.lastUpdated < 2 * 60 * 1000
        ) {
          void get().loadAlerts(id);
          return;
        }

        if (typeof navigator !== "undefined" && !navigator.onLine && currentEntry?.data) {
          // Offline mode with cached data
          void get().loadAlerts(id);
          return;
        }

        weatherControllers.get(id)?.abort();
        const controller = new AbortController();
        weatherControllers.set(id, controller);
        const seq = (weatherSeq.get(id) ?? 0) + 1;
        weatherSeq.set(id, seq);

        set((s) => ({
          weatherByCity: {
            ...s.weatherByCity,
            [id]: { ...s.weatherByCity[id], status: "loading" },
          },
        }));

        try {
          const data = await getWeather(
            city.latitude,
            city.longitude,
            controller.signal
          );
          if (
            controller.signal.aborted ||
            weatherSeq.get(id) !== seq ||
            !get().cities.some((c) => c.id === id)
          ) {
            return;
          }
          pendingRetryIds.delete(id);
          set((s) => ({
            weatherByCity: {
              ...s.weatherByCity,
              [id]: { status: "ready", data, lastUpdated: Date.now(), stale: false },
            },
          }));
        } catch (e) {
          if (
            isAbortError(e) ||
            controller.signal.aborted ||
            weatherSeq.get(id) !== seq ||
            !get().cities.some((c) => c.id === id)
          ) {
            return;
          }
          pendingRetryIds.add(id);
          set((s) => ({
            weatherByCity: {
              ...s.weatherByCity,
              // Keep cached data if available and mark stale
              [id]: {
                status: s.weatherByCity[id]?.data ? "ready" : "error",
                data: s.weatherByCity[id]?.data,
                lastUpdated: s.weatherByCity[id]?.lastUpdated,
                stale: Boolean(s.weatherByCity[id]?.data),
                error: (e as Error).message,
              },
            },
          }));
        } finally {
          if (weatherControllers.get(id) === controller) {
            weatherControllers.delete(id);
          }
        }

        if (get().cities.some((c) => c.id === id) && weatherSeq.get(id) === seq) {
          void get().loadAlerts(id);
        }
      },

      refreshAll: async (force = false) => {
        await Promise.all(get().cities.map((c) => get().loadWeather(c.id, force)));
      },

      flushPendingRetries: async () => {
        const ids = Array.from(pendingRetryIds);
        pendingRetryIds.clear();
        await Promise.all(ids.map((id) => get().loadWeather(id, true)));
      },

      resetAll: () => {
        abortAllRequests();
        pendingRetryIds.clear();
        weatherSeq.clear();
        alertSeq.clear();
        aqSeq.clear();
        set({
          cities: [],
          selectedId: null,
          settings: DEFAULT_SETTINGS,
          hasOnboarded: false,
          weatherByCity: {},
          alertsByCity: {},
          airQualityByCity: {},
          notifiedAlertIds: [],
        });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => createSafeStorage()),
      // Persist trimmed weatherByCity for offline-first support (#77)
      partialize: (state) => {
        const trimmedWeather: Record<string, WeatherEntry> = {};
        for (const [id, entry] of Object.entries(state.weatherByCity)) {
          if (!state.cities.some((c) => c.id === id)) continue;
          trimmedWeather[id] = entry.data
            ? { ...entry, data: trimWeatherForCache(entry.data) }
            : entry;
        }
        return {
          cities: state.cities,
          selectedId: state.selectedId,
          settings: state.settings,
          hasOnboarded: state.hasOnboarded,
          weatherByCity: trimmedWeather,
          notifiedAlertIds: state.notifiedAlertIds,
        };
      },
      version: 4,
      migrate: (persisted) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        const rawSettings = (p.settings ?? {}) as Partial<Settings> & {
          apiKey?: unknown;
          unit?: unknown;
        };
        const {
          apiKey: _droppedApiKey,
          unit: _droppedUnit,
          ...restSettings
        } = rawSettings;
        return {
          ...p,
          notifiedAlertIds: Array.isArray(p.notifiedAlertIds)
            ? p.notifiedAlertIds
            : [],
          settings: {
            ...DEFAULT_SETTINGS,
            enableNotifications: true,
            ...restSettings,
          },
        };
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        const rawSettings = (p.settings ?? {}) as Partial<Settings> & {
          apiKey?: unknown;
          unit?: unknown;
        };
        const {
          apiKey: _droppedApiKey,
          unit: _droppedUnit,
          ...restSettings
        } = rawSettings;
        return {
          ...current,
          ...p,
          settings: {
            ...DEFAULT_SETTINGS,
            ...restSettings,
          },
        };
      },
    }
  )
);
