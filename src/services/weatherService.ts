// ── SERVICE LAYER: orchestrates data fetch + normalization ──

import { fetchForecast } from "../data/openMeteoClient";
import type { NormalizedWeather, RawForecastResponse } from "../data/types";

function toIsoUtc(value: string | number, utcOffsetSeconds = 0): string {
  if (typeof value === "number") {
    return new Date(value * 1000).toISOString();
  }
  // If string already includes a timezone designator (Z or ±HH:MM), parse directly.
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(value)) {
    return new Date(value).toISOString();
  }
  // Otherwise treat naive Open-Meteo timestamp as city-local time and apply offset.
  const hasTime = value.includes("T");
  const asUtcMs = Date.parse(hasTime ? `${value}Z` : `${value}T00:00:00Z`);
  if (Number.isNaN(asUtcMs)) return value;
  return new Date(asUtcMs - utcOffsetSeconds * 1000).toISOString();
}

function normalize(raw: RawForecastResponse): NormalizedWeather {
  if (
    !raw ||
    !raw.current ||
    !Array.isArray(raw.hourly?.time) ||
    !Array.isArray(raw.daily?.time)
  ) {
    throw new Error("Received incomplete weather payload from provider.");
  }
  const c = raw.current;
  const offset = raw.utc_offset_seconds ?? 0;

  const hourly = raw.hourly.time.map((time, i) => {
    const temp = raw.hourly.temperature_2m[i] ?? c.temperature_2m;
    return {
      time: toIsoUtc(time, offset),
      temperature: temp,
      weatherCode: raw.hourly.weather_code[i] ?? c.weather_code,
      isDay: raw.hourly.is_day[i] === 1,
      precipProbability: raw.hourly.precipitation_probability[i] ?? 0,
      apparentTemperature: raw.hourly.apparent_temperature[i] ?? temp,
      humidity: raw.hourly.relative_humidity_2m[i] ?? 0,
      windSpeed: raw.hourly.wind_speed_10m[i] ?? 0,
      windDirection: raw.hourly.wind_direction_10m[i] ?? 0,
      windGusts: raw.hourly.wind_gusts_10m?.[i],
      visibility: raw.hourly.visibility?.[i],
      cloudCover: raw.hourly.cloud_cover?.[i],
      dewPoint: raw.hourly.dew_point_2m?.[i],
      snowfall: raw.hourly.snowfall?.[i],
    };
  });

  const daily = raw.daily.time.map((date, i) => ({
    date: toIsoUtc(date, offset),
    weatherCode: raw.daily.weather_code[i] ?? c.weather_code,
    tempMax: raw.daily.temperature_2m_max[i] ?? c.temperature_2m,
    tempMin: raw.daily.temperature_2m_min[i] ?? c.temperature_2m,
    sunrise: toIsoUtc(raw.daily.sunrise[i] ?? date, offset),
    sunset: toIsoUtc(raw.daily.sunset[i] ?? date, offset),
    uvIndexMax: raw.daily.uv_index_max[i] ?? 0,
    uvIndexClearSkyMax: raw.daily.uv_index_clear_sky_max?.[i],
    precipProbabilityMax: raw.daily.precipitation_probability_max[i] ?? 0,
    windMax: raw.daily.wind_speed_10m_max[i] ?? 0,
    windGustsMax: raw.daily.wind_gusts_10m_max?.[i],
  }));

  const nowMs = Date.now();
  const currentHourIdx = hourly.findIndex(
    (h) => new Date(h.time).getTime() >= nowMs - 3600_000
  );
  const currentHour = currentHourIdx >= 0 ? hourly[currentHourIdx] : undefined;

  const minutely15 = raw.minutely_15?.time?.map((time, i) => ({
    time: toIsoUtc(time, offset),
    precipProbability: raw.minutely_15?.precipitation_probability?.[i] ?? 0,
    precipitation: raw.minutely_15?.precipitation?.[i] ?? 0,
  }));

  return {
    timezone: raw.timezone,
    current: {
      time: toIsoUtc(c.time, offset),
      temperature: c.temperature_2m,
      feelsLike: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      isDay: c.is_day === 1,
      precipitation: c.precipitation,
      weatherCode: c.weather_code,
      windSpeed: c.wind_speed_10m,
      windDirection: c.wind_direction_10m,
      windGusts: c.wind_gusts_10m ?? currentHour?.windGusts,
      visibility: currentHour?.visibility,
      cloudCover: c.cloud_cover ?? currentHour?.cloudCover,
      dewPoint: currentHour?.dewPoint,
      pressure: c.surface_pressure,
    },
    hourly,
    minutely15,
    daily,
    todayHigh: daily[0]?.tempMax ?? c.temperature_2m,
    todayLow: daily[0]?.tempMin ?? c.temperature_2m,
  };
}

export function upcomingNowcast(
  weather: NormalizedWeather,
  count = 8
): NonNullable<NormalizedWeather["minutely15"]> {
  const list = weather.minutely15 ?? [];
  if (list.length === 0) return [];
  const now = Date.now();
  const idx = list.findIndex((p) => new Date(p.time).getTime() >= now - 900_000);
  if (idx === -1) return [];
  return list.slice(idx, idx + count);
}

export function upcomingHours(
  weather: NormalizedWeather,
  count = 24
): NormalizedWeather["hourly"] {
  const now = Date.now();
  const idx = weather.hourly.findIndex(
    (h) => new Date(h.time).getTime() >= now - 3600_000
  );
  if (idx === -1) return [];
  return weather.hourly.slice(idx, idx + count);
}

export async function getWeather(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<NormalizedWeather> {
  const raw = await fetchForecast(latitude, longitude, signal);
  return normalize(raw);
}
