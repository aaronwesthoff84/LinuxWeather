// ── SERVICE LAYER: Air Quality normalization ──

import {
  fetchAirQuality,
  type RawAirQualityResponse,
} from "../data/airQualityClient";

export interface AirQuality {
  usAqi: number;
  label: string;
  dominantPollutant: string;
  pm25?: number;
  pm10?: number;
  ozone?: number;
  no2?: number;
  so2?: number;
  co?: number;
}

export function aqiLabel(aqi: number): string {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Sensitive";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";
  return "Hazardous";
}

export function normalizeAirQuality(
  raw: RawAirQualityResponse
): AirQuality | null {
  const c = raw.current;
  if (!c || typeof c.us_aqi !== "number" || !Number.isFinite(c.us_aqi)) {
    return null;
  }

  const candidates: Array<[string, number | undefined]> = [
    ["PM2.5", c.pm2_5],
    ["PM10", c.pm10],
    ["O₃", c.ozone],
    ["NO₂", c.nitrogen_dioxide],
    ["SO₂", c.sulphur_dioxide],
    ["CO", c.carbon_monoxide !== undefined ? c.carbon_monoxide / 100 : undefined],
  ];

  let dominant = "PM2.5";
  let highest = -1;
  for (const [name, value] of candidates) {
    if (typeof value === "number" && value > highest) {
      highest = value;
      dominant = name;
    }
  }

  return {
    usAqi: Math.round(c.us_aqi),
    label: aqiLabel(c.us_aqi),
    dominantPollutant: dominant,
    pm25: c.pm2_5,
    pm10: c.pm10,
    ozone: c.ozone,
    no2: c.nitrogen_dioxide,
    so2: c.sulphur_dioxide,
    co: c.carbon_monoxide,
  };
}

export async function getAirQuality(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<AirQuality | null> {
  const raw = await fetchAirQuality(latitude, longitude, signal);
  return normalizeAirQuality(raw);
}
