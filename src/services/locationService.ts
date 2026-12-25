// ── SERVICE LAYER: city search / add / detect ──

import { fetchTimezone, searchPlaces } from "../data/openMeteoClient";
import { detectLocation, reverseGeocode } from "../data/geolocationClient";
import type { City } from "../data/types";

export async function searchCities(query: string): Promise<City[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const res = await searchPlaces(trimmed);
  return (res.results ?? []).map((r) => ({
    id: String(r.id),
    name: r.name,
    region: r.admin1,
    country: r.country,
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

/** Detect the device's location and build a City entry. */
export async function detectCurrentCity(): Promise<City> {
  const loc = await detectLocation();
  let name = loc.name;
  let region = loc.region;
  let country = loc.country;

  if (!name) {
    try {
      const rev = await reverseGeocode(loc.latitude, loc.longitude);
      name = rev.name;
      region = region ?? rev.region;
      country = country ?? rev.country;
    } catch {
      // Fall back to IANA timezone city segment below
    }
  }

  if (!name) {
    try {
      const timezone = await fetchTimezone(loc.latitude, loc.longitude);
      name = timezone.split("/").pop()?.replace(/_/g, " ");
    } catch {
      name = "Current Location";
    }
  }

  return {
    id: "current-location",
    name: name ?? "Current Location",
    region,
    country,
    latitude: loc.latitude,
    longitude: loc.longitude,
    isCurrent: true,
  };
}
