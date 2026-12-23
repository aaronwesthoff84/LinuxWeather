// ── DATA-ACCESS LAYER: NOAA NWS Weather Alerts Client ──

import { fetchWithTimeout } from "./fetchWithTimeout";

export interface RawAlertFeature {
  properties: {
    headline?: string;
    event?: string;
    severity?: string;
    description?: string;
    instruction?: string;
    effective?: string;
    expires?: string;
    parameters?: {
      NWSheadline?: string[];
    };
  };
  id?: string;
}

export interface RawAlertResponse {
  features?: RawAlertFeature[];
}

export async function fetchUSAlerts(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<RawAlertResponse> {
  // Only query US bounding box roughly to avoid unnecessary failures/delays for non-US points
  if (lat < 24 || lat > 49 || lon < -125 || lon > -66) {
    return { features: [] };
  }

  const url = `https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`;
  // User-Agent is a forbidden fetch header in browsers/webviews; packaged builds
  // identify requests via `app.windows[0].userAgent` in src-tauri/tauri.conf.json.
  const res = await fetchWithTimeout(url, {
    headers: {
      Accept: "application/geo+json",
    },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Alert fetch failed (${res.status})`);
  }
  return (await res.json()) as RawAlertResponse;
}
