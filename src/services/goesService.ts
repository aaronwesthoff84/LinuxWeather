import { fetchWithTimeout } from "../data/fetchWithTimeout";
import type { RadarBundle } from "./radarService";

const endpoint = "https://nowcoast.noaa.gov/geoserver/satellite/ows";
const layer = "goes_longwave_imagery";

export function goesTimes(xml: string, now: number) {
  const block = xml.split("<Name>" + layer + "</Name>")[1]?.split("</Layer>")[0];
  const times = block?.match(/<Dimension\b[^>]*name="time"[^>]*>([^<]+)<\/Dimension>/)?.[1];
  return [
    ...new Set(
      (times ?? "")
        .split(",")
        .map((t) => Date.parse(t.trim()))
        .filter((t) => t <= now && now - t <= 110 * 60000)
    ),
  ].sort((a, b) => a - b);
}

export async function getGoesBundle(): Promise<RadarBundle> {
  const response = await fetchWithTimeout(endpoint + "?service=WMS&request=GetCapabilities", {
    timeoutMs: 6000,
  });
  if (!response.ok) throw new Error("Satellite scan list unavailable");
  const xml = await response.text();
  const now = Date.now();
  const times = goesTimes(xml, now);
  if (!times.length || now - times[times.length - 1]! > 1200000)
    throw new Error("No fresh GOES scans");
  const frames = times.map((timestamp) => ({
    timestamp,
    forecast: false,
    goes: true,
    tileUrlTemplate:
      endpoint +
      "?service=WMS&version=1.1.1&request=GetMap&layers=" +
      layer +
      "&styles=&srs=EPSG:3857&format=image/png&transparent=true&time=" +
      new Date(timestamp).toISOString(),
  }));
  return { frames, defaultIndex: frames.length - 1 };
}

// Convert the padded Leaflet pixel bounds to a single Web Mercator WMS request.
export function goesUrl(
  template: string,
  zoom: number,
  origin: { x: number; y: number },
  size: { x: number; y: number }
) {
  const half = Math.PI * 6378137;
  const unit = (2 * half) / (256 * 2 ** zoom);
  const left = origin.x * unit - half,
    top = half - origin.y * unit;
  return (
    template +
    "&bbox=" +
    [left, top - size.y * unit, left + size.x * unit, top].join(",") +
    "&width=" +
    size.x +
    "&height=" +
    size.y
  );
}
