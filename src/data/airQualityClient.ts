// ── DATA-ACCESS LAYER: Open-Meteo Air Quality API (key-free) ──

import { fetchWithTimeout } from "./fetchWithTimeout";

const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

export interface RawAirQualityResponse {
  timezone?: string;
  hourly?: { time: number[]; us_aqi: (number | null)[] };
  current?: {
    time?: number;
    us_aqi_pm2_5?: number;
    us_aqi_pm10?: number;
    us_aqi_ozone?: number;
    us_aqi_nitrogen_dioxide?: number;
    us_aqi_sulphur_dioxide?: number;
    us_aqi_carbon_monoxide?: number;
    us_aqi?: number;
    pm2_5?: number;
    pm10?: number;
    ozone?: number;
    nitrogen_dioxide?: number;
    sulphur_dioxide?: number;
    carbon_monoxide?: number;
  };
}

export async function fetchAirQuality(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<RawAirQualityResponse> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: "auto",
    timeformat: "unixtime",
    past_days: "1",
    forecast_days: "1",
    hourly: "us_aqi",
    current: [
      "us_aqi_pm2_5",
      "us_aqi_pm10",
      "us_aqi_ozone",
      "us_aqi_nitrogen_dioxide",
      "us_aqi_sulphur_dioxide",
      "us_aqi_carbon_monoxide",
      "us_aqi",
      "pm2_5",
      "pm10",
      "ozone",
      "nitrogen_dioxide",
      "sulphur_dioxide",
      "carbon_monoxide",
    ].join(","),
  });
  const res = await fetchWithTimeout(`${AIR_QUALITY_URL}?${params.toString()}`, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Air quality request failed (${res.status})`);
  }
  return (await res.json()) as RawAirQualityResponse;
}
