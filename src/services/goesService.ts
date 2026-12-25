import { fetchWithTimeout } from "../data/fetchWithTimeout";
import { closestFrame } from "./mapTimeline";
import { recentScans } from "./radarMotion";
import type { RadarBundle, RadarFrame } from "./radarService";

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

export async function getGoesBundle(signal?: AbortSignal): Promise<RadarBundle> {
  const response = await fetchWithTimeout(endpoint + "?service=WMS&request=GetCapabilities", {
    timeoutMs: 6000,
    signal,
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

export function satelliteStep(frames: RadarFrame[], now: number, offset: number) {
  if (offset <= 0) {
    const scan = frames[closestFrame(frames, now, offset)];
    if (!scan?.goes || (offset < 0 && Math.abs(scan.timestamp - now - offset * 60000) > 5 * 60000))
      return;
    return { scan, previous: undefined, ratio: 0, key: String(scan.timestamp) };
  }
  const pair = recentScans(frames, now);
  if (!pair?.latest.goes || !pair.previous.goes) return;
  const { previous, latest: scan } = pair;
  const target = now + offset * 60000;
  return {
    scan,
    previous,
    ratio: (target - scan.timestamp) / (scan.timestamp - previous.timestamp),
    key: [previous.timestamp, scan.timestamp, target].join("/"),
  };
}

// Longwave IR has a 2 km ground sample distance. Estimate its Web Mercator
// resolution at the center latitude independently of RainViewer's tile limit.
export function satelliteZoom(latitude: number, zoom: number, width: number, height: number) {
  const native = Math.log2((156543.033928 * Math.cos((latitude * Math.PI) / 180)) / 2000);
  const limit = zoom + Math.floor(Math.log2(1792 / Math.max(1, width, height)));
  return Math.max(0, Math.min(Math.ceil(native), zoom + 1, limit));
}

export class ScanCache {
  private images = new Map<string, ImageData>();
  private bytes = 0;
  constructor(private budget = 64 * 1024 * 1024) {}
  get(key: string) {
    const image = this.images.get(key);
    if (image) {
      this.images.delete(key);
      this.images.set(key, image);
    }
    return image;
  }
  put(key: string, image: ImageData) {
    const bytes = image.data.byteLength;
    if (bytes > this.budget || this.images.has(key)) return;
    while (this.bytes + bytes > this.budget) {
      const [oldest, old] = this.images.entries().next().value!;
      this.images.delete(oldest);
      this.bytes -= old.data.byteLength;
    }
    this.images.set(key, image);
    this.bytes += bytes;
  }
}
