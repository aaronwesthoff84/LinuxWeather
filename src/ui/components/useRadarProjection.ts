import { goesUrl } from "../../services/goesService";
import { useEffect, useState, type RefObject } from "react";
import L from "leaflet";
import { coversRadarView, radarSourceZoom, type recentScans } from "../../services/radarMotion";

type Pair = NonNullable<ReturnType<typeof recentScans>>;
async function mosaic(
  template: string,
  zoom: number,
  origin: L.Point,
  size: L.Point,
  signal: AbortSignal
) {
  const canvas = document.createElement("canvas");
  canvas.width = size.x;
  canvas.height = size.y;
  const context = canvas.getContext("2d")!;
  const tiles: Promise<void>[] = [];
  const count = 2 ** zoom;
  for (
    let y = Math.max(0, Math.floor(origin.y / 256));
    y < Math.min(count, Math.ceil((origin.y + size.y) / 256));
    y++
  ) {
    for (let x = Math.floor(origin.x / 256); x < Math.ceil((origin.x + size.x) / 256); x++) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = L.Util.template(template, { x: ((x % count) + count) % count, y, z: zoom });
      tiles.push(
        img.decode().then(() => {
          if (!signal.aborted) context.drawImage(img, x * 256 - origin.x, y * 256 - origin.y);
        })
      );
    }
  }
  await Promise.all(tiles);
  signal.throwIfAborted();
  return context.getImageData(0, 0, size.x, size.y);
}

async function prepare(map: L.Map, pair: Pair, signal: AbortSignal) {
  // Read the same native tiles as playback, including a border for incoming storms.
  const view = map.getSize();
  const zoom = radarSourceZoom(map.getZoom(), view.x, view.y);
  const scale = map.getZoomScale(zoom, map.getZoom());
  const size = view.multiplyBy(scale).ceil().add([192, 192]);
  const origin = map.project(map.getCenter(), zoom).subtract(size.divideBy(2)).round();
  const read = async (frame: Pair["latest"]) => {
    if (!frame.goes) return mosaic(frame.tileUrlTemplate, zoom, origin, size, signal);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = goesUrl(frame.tileUrlTemplate, zoom, origin, size);
    await img.decode();
    signal.throwIfAborted();
    const canvas = document.createElement("canvas");
    canvas.width = size.x;
    canvas.height = size.y;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const image = ctx.getImageData(0, 0, size.x, size.y);
    if (!image.data.some((value, i) => i % 4 === 3 && value > 0))
      throw new Error("No satellite coverage");
    return image;
  };
  if (pair.previous === pair.latest) {
    const observed = await read(pair.latest);
    return { pair, observed, origin, zoom, size };
  }
  const [older, image] = await Promise.all([read(pair.previous), read(pair.latest)]);
  signal.throwIfAborted();
  const worker = new Worker(new URL("../../services/radar.worker.ts", import.meta.url), {
    type: "module",
  });
  signal.addEventListener("abort", () => worker.terminate(), { once: true });
  worker.postMessage(
    {
      older,
      image,
      infrared: !!pair.latest.goes,
      radius: Math.max(2, Math.round(24 * 2 ** (zoom - 7))),
    },
    [older.data.buffer, image.data.buffer]
  );
  return { pair, worker, zoom, origin, size };
}

type Projection = Awaited<ReturnType<typeof prepare>>;
export function useRadarProjection(
  mapRef: RefObject<L.Map | null>,
  pair: Pair | undefined,
  target: number,
  cityId: string
) {
  const [result, setResult] = useState<Projection>();
  const [failed, setFailed] = useState<Pair>();
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pair) return;
    let controller: AbortController | undefined;
    let timer = 0;
    let cached: Projection | undefined;
    let retry = 0,
      retried = false;
    function covers(view: L.Map, field: Projection) {
      const { zoom, origin, size } = field;
      const center = view.project(view.getCenter(), zoom).subtract(origin);
      const bounds = view.getSize();
      return coversRadarView(zoom, view.getZoom(), bounds.x, bounds.y, center, size);
    }
    const refresh = () => {
      window.clearTimeout(retry);
      if (cached && covers(map, cached)) {
        setResult({ ...cached });
        return;
      }
      cached = undefined;
      controller?.abort();
      window.clearTimeout(timer);
      setFailed(undefined);
      setResult(undefined);
      timer = window.setTimeout(() => {
        controller = new AbortController();
        const { signal } = controller;
        const timeout = window.setTimeout(() => {
          controller?.abort();
          setFailed(pair);
        }, 10000);
        signal.addEventListener("abort", () => window.clearTimeout(timeout));
        prepare(map, pair, signal)
          .then((value) => {
            if (!signal.aborted) {
              cached = value;
              if (value.worker)
                value.worker.onerror = () => {
                  if (!signal.aborted) {
                    cached = undefined;
                    setResult(undefined);
                    setFailed(pair);
                    controller?.abort();
                  }
                };
              setResult(value);
            }
          })
          .catch(() => {
            if (!signal.aborted) {
              setFailed(pair);
              // Allow a provider cooldown before a single retry of this view.
              if (!retried)
                retry = window.setTimeout(() => {
                  retried = true;
                  refresh();
                }, 15000);
            }
          })
          .finally(() => window.clearTimeout(timeout));
      }, 120);
    };
    refresh();
    map.on("moveend resize", refresh);
    return () => {
      window.clearTimeout(retry);
      map.off("moveend resize", refresh);
      controller?.abort();
      window.clearTimeout(timer);
    };
  }, [mapRef, pair, cityId]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pair || !result || result.pair !== pair) return;
    const { worker, origin, zoom, size } = result;
    const canvas = L.DomUtil.create("canvas", "leaflet-zoom-hide", map.getPanes().overlayPane);
    const scale = map.getZoomScale(map.getZoom(), zoom);
    canvas.width = size.x;
    canvas.height = size.y;
    canvas.style.cssText =
      "position:absolute;pointer-events:none;opacity:.7;width:" +
      size.x * scale +
      "px;height:" +
      size.y * scale +
      "px";
    if (pair.latest.goes) canvas.style.filter = "contrast(1.55) brightness(.88)";
    L.DomUtil.setPosition(canvas, map.latLngToLayerPoint(map.unproject(origin, zoom)));
    if (!worker) {
      canvas.getContext("2d")!.putImageData(result.observed, 0, 0);
      return () => canvas.remove();
    }
    const ratio =
      (target - pair.latest.timestamp) / (pair.latest.timestamp - pair.previous.timestamp);
    const ctx = canvas.getContext("2d")!;
    const receive = ({ data }: MessageEvent) => {
      if (data.ratio !== ratio) return;
      ctx.putImageData(new ImageData(data.pixels, size.x, size.y), 0, 0);
    };
    worker.addEventListener("message", receive);
    worker.postMessage(ratio);
    return () => {
      worker.removeEventListener("message", receive);
      canvas.remove();
    };
  }, [mapRef, pair, result, target]);
  return {
    active: !!pair && failed !== pair,
    loading: !!pair && failed !== pair && result?.pair !== pair,
  };
}
