// ── DATA-ACCESS LAYER: all HTTP calls live here ──
// Open-Meteo requires NO API key. If swapping in a paid provider, keep the key
// on the Tauri/Rust side rather than storing it in client settings.

import { fetchWithTimeout } from "./fetchWithTimeout";
import type { RawForecastResponse, RawGeocodeResponse } from "./types";

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetchWithTimeout(url, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}) for ${url}`);
  }
  return (await res.json()) as T;
}

export async function fetchForecast(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<RawForecastResponse> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: "auto",
    timeformat: "unixtime",
    temperature_unit: "fahrenheit",
    wind_speed_unit: "mph",
    forecast_days: "10",
    past_days: "1",
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m",
      "wind_gusts_10m",
      "cloud_cover",
      "surface_pressure",
    ].join(","),
    hourly: [
      "temperature_2m",
      "weather_code",
      "is_day",
      "precipitation_probability",
      "precipitation",
      "apparent_temperature",
      "relative_humidity_2m",
      "wind_speed_10m",
      "wind_direction_10m",
      "wind_gusts_10m",
      "visibility",
      "cloud_cover",
      "dew_point_2m",
      "uv_index",
      "surface_pressure",
      "snowfall",
    ].join(","),
    minutely_15: ["precipitation_probability", "precipitation"].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "uv_index_max",
      "uv_index_clear_sky_max",
      "precipitation_probability_max",
      "precipitation_sum",
      "wind_speed_10m_max",
      "wind_gusts_10m_max",
    ].join(","),
  });
  return getJson<RawForecastResponse>(
    `${FORECAST_URL}?${params.toString()}`,
    signal
  );
}

export async function fetchTimezone(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<string> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: "auto",
    forecast_days: "1",
    current: "temperature_2m",
  });
  const res = await getJson<{ timezone: string }>(
    `${FORECAST_URL}?${params.toString()}`,
    signal
  );
  return res.timezone;
}

export async function searchPlaces(
  query: string,
  signal?: AbortSignal
): Promise<RawGeocodeResponse> {
  const params = new URLSearchParams({
    name: query,
    count: "10",
    language: "en",
    format: "json",
  });
  return getJson<RawGeocodeResponse>(
    `${GEOCODE_URL}?${params.toString()}`,
    signal
  );
}
