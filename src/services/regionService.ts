import { fetchWithTimeout } from "../data/fetchWithTimeout";

export type RegionLayer = "temperature" | "wind" | "airQuality" | "precipitation" | "satellite";
export const SIDE = 7;
export interface Sample {
  value: number;
  u: number;
  v: number;
}
interface Location {
  hourly: Record<string, (number | null)[]> & { time: number[] };
}
export interface RegionData {
  times: number[];
  locations: Location[];
}
type Stop = [number, string];
export const scales: Record<RegionLayer, Stop[]> = {
  precipitation: [
    [0, "#388fff"],
    [2, "#52db89"],
    [8, "#ffd53e"],
    [20, "#eb4f62"],
    [50, "#edbcff"],
  ],
  satellite: [
    [0, "#8396b2"],
    [100, "#ffffff"],
  ],
  temperature: [
    [-40, "#ab8ce9"],
    [0, "#6231b4"],
    [20, "#244bcc"],
    [36, "#258fc9"],
    [50, "#3ba3ae"],
    [64, "#7eb955"],
    [80, "#f1bc37"],
    [95, "#ef632a"],
    [110, "#cd244b"],
    [130, "#871841"],
  ],
  wind: [
    [0, "#123160"],
    [8, "#1b659c"],
    [18, "#2c92ac"],
    [32, "#32bda0"],
    [50, "#b9d47c"],
    [75, "#f69550"],
  ],
  airQuality: [
    [0, "#168843"],
    [50, "#49bd45"],
    [51, "#c5ac21"],
    [100, "#e6c437"],
    [101, "#ec9224"],
    [150, "#ef7826"],
    [151, "#df3f42"],
    [200, "#c42338"],
    [201, "#992275"],
    [300, "#7d2267"],
    [301, "#791832"],
    [500, "#491021"],
  ],
};

const cache = new Map<string, { expires: number; data: RegionData }>();

export async function loadRegion(
  points: { lat: number; lng: number }[],
  air: boolean,
  signal: AbortSignal
) {
  const params = new URLSearchParams({
    latitude: points.map((p) => p.lat.toFixed(4)).join(","),
    longitude: points.map((p) => p.lng.toFixed(4)).join(","),
    hourly: air
      ? "us_aqi"
      : "temperature_2m,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation",
    past_hours: "3",
    forecast_hours: "4",
    timeformat: "unixtime",
  });
  if (!air) {
    params.set("wind_speed_unit", "mph");
    params.set("temperature_unit", "fahrenheit");
  }
  const endpoint = air
    ? "https://air-quality-api.open-meteo.com/v1/air-quality"
    : "https://api.open-meteo.com/v1/forecast";
  const url = endpoint + "?" + params.toString();
  const entry = cache.get(url);
  if (entry && entry.expires > Date.now()) return entry.data;
  const response = await fetchWithTimeout(url, { signal, timeoutMs: 22000 });
  if (!response.ok)
    throw new Error(
      response.status === 429
        ? "Regional data rate limit reached. Try again later."
        : "Regional weather unavailable."
    );
  const locations: Location[] = await response.json();
  const times = locations[0]?.hourly?.time?.map((t) => t * 1000);
  if (
    !times?.length ||
    locations.length !== points.length ||
    locations.some((l) => times.some((t, i) => l.hourly.time[i]! * 1000 !== t))
  ) {
    throw new Error("Incomplete regional forecast.");
  }
  const data = { locations, times };
  if (cache.size >= 12) cache.delete(cache.keys().next().value!);
  cache.set(url, { expires: Date.now() + 600000, data });
  return data;
}

export function sampleFrame(data: RegionData, layer: RegionLayer, index: number) {
  return data.locations.map(({ hourly }) => {
    const key = {
      temperature: "temperature_2m",
      wind: "wind_speed_10m",
      airQuality: "us_aqi",
      precipitation: "precipitation",
      satellite: "cloud_cover",
    }[layer];
    const value = hourly[key]?.[index];
    const direction = hourly.wind_direction_10m?.[index];
    if (value == null || (layer === "wind" && direction == null)) return null;
    // Meteorological bearings indicate where wind comes from. Screen Y increases southward.
    const angle = ((direction ?? 0) * Math.PI) / 180;
    return { value, u: -Math.sin(angle) * value, v: Math.cos(angle) * value };
  });
}

export function sampleAtTime(data: RegionData, layer: RegionLayer, time: number) {
  // Hourly precipitation totals represent the preceding hour. Center each on its interval.
  const target = layer === "precipitation" ? time + 1800000 : time;
  const end = data.times.findIndex((t) => t >= target);
  if (end < 0 || target < data.times[0]!) return [];
  const right = sampleFrame(data, layer, end);
  if (data.times[end] === target) return right;
  const start = data.times[end - 1]!;
  const fraction = (target - start) / (data.times[end]! - start);
  return sampleFrame(data, layer, end - 1).map((a, i) => {
    const b = right[i];
    if (!a || !b) return null;
    const mix = (key: keyof Sample) => a[key] + (b[key] - a[key]) * fraction;
    const u = mix("u"),
      v = mix("v");
    return { value: layer === "wind" ? Math.hypot(u, v) : mix("value"), u, v };
  });
}

export function interpolate(grid: (Sample | null)[], x: number, y: number): Sample | null {
  if (x < 0 || y < 0 || x > 1 || y > 1) return null;
  const gx = x * (SIDE - 1),
    gy = y * (SIDE - 1);
  const col = Math.min(SIDE - 2, Math.floor(gx)),
    row = Math.min(SIDE - 2, Math.floor(gy));
  const i = row * SIDE + col;
  const a = grid[i],
    b = grid[i + 1],
    c = grid[i + SIDE],
    d = grid[i + SIDE + 1];
  if (!a || !b || !c || !d) return null;
  const fx = gx - col,
    fy = gy - row;
  const mix = (k: keyof Sample) =>
    (a[k] * (1 - fx) + b[k] * fx) * (1 - fy) + (c[k] * (1 - fx) + d[k] * fx) * fy;
  return { value: mix("value"), u: mix("u"), v: mix("v") };
}

export function palette(layer: RegionLayer) {
  const stops = scales[layer].map(([n, hex]) => ({
    n,
    rgb: [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
  }));
  return Array.from({ length: 541 }, (_, i) => {
    const value = i - 40;
    const j = stops.findIndex((s) => s.n >= value);
    if (j < 0) return stops[stops.length - 1]!.rgb;
    if (j === 0) return stops[0]!.rgb;
    const a = stops[j - 1]!,
      b = stops[j]!;
    return a.rgb.map((v, k) => Math.round(v + ((b.rgb[k]! - v) * (value - a.n)) / (b.n - a.n)));
  });
}
