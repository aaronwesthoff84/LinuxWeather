// ── DATA-ACCESS LAYER: resolve the user's current location ──
// Strategy: browser Geolocation API first (with reverse geocoding for the
// real city name); if unavailable/denied, fall back to key-free IP lookup.

import { fetchWithTimeout } from "./fetchWithTimeout";

export interface DetectedLocation {
  latitude: number;
  longitude: number;
  name?: string;
  region?: string;
  country?: string;
}

function browserGeolocation(): Promise<DetectedLocation> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Geolocation unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
    );
  });
}

export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<{ name?: string; region?: string; country?: string }> {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
    String(latitude)
  )}&longitude=${encodeURIComponent(String(longitude))}&localityLanguage=en`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error("Reverse geocoding failed");
  const data = (await res.json()) as {
    city?: string;
    locality?: string;
    principalSubdivision?: string;
    countryName?: string;
  };
  return {
    name: data.city || data.locality || undefined,
    region: data.principalSubdivision || undefined,
    country: data.countryName || undefined,
  };
}

async function ipGeolocation(signal?: AbortSignal): Promise<DetectedLocation> {
  // Primary: GeoJS (no Cloudflare bot challenge for desktop webviews or CLI).
  try {
    const res = await fetchWithTimeout("https://get.geojs.io/v1/ip/geo.json", {
      headers: { Accept: "application/json" },
      signal,
    });
    if (res.ok) {
      const data = (await res.json()) as {
        latitude: string | number;
        longitude: string | number;
        city?: string;
        region?: string;
        country?: string;
      };
      const lat = Number(data.latitude);
      const lon = Number(data.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        return {
          latitude: lat,
          longitude: lon,
          name: data.city || undefined,
          region: data.region || undefined,
          country: data.country || undefined,
        };
      }
    }
  } catch {
    // Fall through to ipapi.co fallback
  }

  const res = await fetchWithTimeout("https://ipapi.co/json/", {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error("IP geolocation failed");
  const data = (await res.json()) as {
    latitude: number;
    longitude: number;
    city?: string;
    region?: string;
    country_name?: string;
  };
  return {
    latitude: data.latitude,
    longitude: data.longitude,
    name: data.city || undefined,
    region: data.region || undefined,
    country: data.country_name || undefined,
  };
}

export async function detectLocation(): Promise<DetectedLocation> {
  try {
    return await browserGeolocation();
  } catch {
    return await ipGeolocation();
  }
}
