// ── SERVICE LAYER: trimmed offline cache & quota-safe storage (#77) ──

import type { StateStorage } from "zustand/middleware";
import type { NormalizedWeather } from "../data/types";

const MAX_CACHED_HOURS = 48;
const MAX_CACHED_DAYS = 10;

export function trimWeatherForCache(
  weather: NormalizedWeather
): NormalizedWeather {
  const now = Date.now();
  const startIdx = weather.hourly.findIndex(
    (h) => new Date(h.time).getTime() >= now - 3600_000
  );
  // Preserve complete calendar days for offline comparisons alongside the next 48 hours.
  const historyStart = weather.yesterday
    ? weather.hourly.findIndex((h) => h.time >= weather.yesterday!.date)
    : startIdx;
  const trimmedHourly =
    startIdx >= 0
      ? weather.hourly.slice(historyStart < 0 ? startIdx : historyStart, startIdx + MAX_CACHED_HOURS)
      : weather.hourly.slice(-MAX_CACHED_HOURS);

  return {
    timezone: weather.timezone,
    current: weather.current,
    hourly: trimmedHourly,
    minutely15: weather.minutely15?.filter((p) => Date.parse(p.time) >= now - 900_000).slice(0, 8),
    yesterday: weather.yesterday,
    daily: weather.daily.slice(0, MAX_CACHED_DAYS),
    todayHigh: weather.todayHigh,
    todayLow: weather.todayLow,
  };
}

export function createSafeStorage(): StateStorage {
  return {
    getItem: (name) => {
      try {
        return localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        localStorage.setItem(name, value);
      } catch {
        // Quota exceeded: retry once without cached weatherByCity
        try {
          const parsed = JSON.parse(value) as {
            state?: Record<string, unknown>;
            version?: number;
          };
          if (parsed?.state && "weatherByCity" in parsed.state) {
            parsed.state.weatherByCity = {};
            localStorage.setItem(name, JSON.stringify(parsed));
          }
        } catch {
          // Ignore unrecoverable storage errors
        }
      }
    },
    removeItem: (name) => {
      try {
        localStorage.removeItem(name);
      } catch {
        // Ignore storage errors
      }
    },
  };
}
