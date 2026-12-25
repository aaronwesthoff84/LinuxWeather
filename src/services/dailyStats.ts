import type { DailyPoint, HourlyPoint, NormalizedWeather } from "../data/types";
import { forecastDayHours } from "./weatherService";

export function stats(values: (number | null | undefined)[]) {
  if (!values.length || !values.every((n): n is number => typeof n === "number" && Number.isFinite(n))) {
    return null;
  }
  return {
    low: Math.min(...values),
    high: Math.max(...values),
    mean: values.reduce((sum, n) => sum + n, 0) / values.length,
  };
}

// A truncated offline series must not masquerade as an entire local day.
export function fullDayHours(weather: NormalizedWeather, day?: DailyPoint) {
  if (!day) return [];
  const hours = forecastDayHours(weather, day.date);
  const nextDay = weather.daily.find((d) => d.date > day.date);
  if (!nextDay || !hours.length) return [];
  const start = Date.parse(day.date);
  const end = Date.parse(nextDay.date);
  if (hours.length !== Math.round((end - start) / 3600000)) return [];
  return hours;
}

export function comparisonValues(day: DailyPoint, hours: HourlyPoint[]) {
  const humidity = stats(hours.map((h) => h.humidity));
  const visibility = stats(hours.map((h) => h.visibility));
  return {
    humidity: humidity ? Math.round(humidity.mean) : null,
    visibility: visibility ? Math.round(visibility.high / 1609.344) : null,
    uv: Math.round(day.uvIndexMax),
    wind: day.windGustsMax == null ? null : Math.round(day.windGustsMax),
    feelsLike: Math.round(day.tempMax),
  };
}

export function rollingPrecipitation(weather: NormalizedWeather) {
  // Hourly amounts are for the hour ending at each timestamp.
  const index = weather.hourly.findIndex((h) => Date.parse(h.time) > Date.parse(weather.current.time));
  const sum = (start: number) => {
    if (start < 0) return null;
    const window = weather.hourly.slice(start, start + 24);
    if (window.length !== 24 || window.some((h, i) =>
      !Number.isFinite(h.precipitation) ||
      Date.parse(h.time) !== Date.parse(window[0]!.time) + i * 3600000
    )) return null;
    return window.reduce((total, h) => total + h.precipitation!, 0);
  };
  return { past: sum(index - 24), next: sum(index) };
}
