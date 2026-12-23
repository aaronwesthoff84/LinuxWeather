// ── DATA-ACCESS LAYER: Open-Meteo Air Quality API (key-free) ──

import { fetchWithTimeout } from "./fetchWithTimeout";

const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

export interface RawAirQualityResponse {
  current?: {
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
    current: [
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
