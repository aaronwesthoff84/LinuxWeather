import { useEffect, useState, useRef, type RefObject } from "react";
import L from "leaflet";
import {
  interpolate,
  loadRegion,
  palette,
  sampleAtTime,
  SIDE,
  type RegionData,
  type RegionLayer,
  type Sample,
} from "../../services/regionService";
import type { City } from "../../data/types";
import { useAppStore } from "../../store/useAppStore";

type Field = { layer: RegionLayer; data: RegionData; origin: L.Point; size: L.Point; zoom: number };
type State = { field?: Field; error?: string; loading: boolean };

const temperatures = palette("temperature", 10);
type LastFrame = { field: Field; time: number; image: ImageData };
function drawField(
  map: L.Map,
  field: Field,
  time: number,
  motion: boolean,
  history: { current: LastFrame | undefined }
) {
  const { origin, size, layer, zoom } = field;
  const grid = sampleAtTime(field.data, layer, time);
  const pane = map.getPanes().overlayPane;
  const canvas = L.DomUtil.create("canvas", "region-colors leaflet-zoom-hide", pane);
  const position = map.latLngToLayerPoint(map.unproject(origin, zoom));
  L.DomUtil.setPosition(canvas, position);
  canvas.width = 220;
  canvas.height = 160;
  canvas.style.width = size.x + "px";
  canvas.style.height = size.y + "px";
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(canvas.width, canvas.height);
  const colors = layer === "temperature" ? temperatures : palette(layer);
  const precision = layer === "temperature" ? 10 : 1;
  for (let i = 0; i < canvas.width * canvas.height; i++) {
    const point = interpolate(
      grid,
      (i % canvas.width) / (canvas.width - 1),
      Math.floor(i / canvas.width) / (canvas.height - 1)
    );
    if (!point) continue;
    const rgb =
      colors[Math.max(0, Math.min(colors.length - 1, Math.round((point.value + 40) * precision)))]!;
    img.data.set(rgb, i * 4);
    img.data[i * 4 + 3] = layer === "satellite" ? point.value * 2.55 : 255;
  }
  const last = history.current;
  history.current = layer === "temperature" ? { field, time, image: img } : undefined;
  let animation = 0;
  if (
    motion &&
    layer === "temperature" &&
    last?.field === field &&
    time > last.time &&
    time - last.time <= 600000
  ) {
    const start = performance.now();
    const blended = ctx.createImageData(img.width, img.height);
    const update = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 850));
      for (let i = 0; i < img.data.length; i++)
        blended.data[i] = last.image.data[i]! * (1 - t) + img.data[i]! * t;
      ctx.putImageData(blended, 0, 0);
      if (t < 1) animation = requestAnimationFrame(update);
    };
    update(start);
  } else ctx.putImageData(img, 0, 0);
  const stop = layer === "wind" ? windParticles(pane, position, size, grid, motion) : null;
  return () => {
    cancelAnimationFrame(animation);
    canvas.remove();
    stop?.();
  };
}

function windParticles(
  pane: HTMLElement,
  position: L.Point,
  size: L.Point,
  grid: (Sample | null)[],
  motion: boolean
) {
  const canvas = L.DomUtil.create("canvas", "wind-trails leaflet-zoom-hide", pane);
  L.DomUtil.setPosition(canvas, position);
  canvas.width = size.x;
  canvas.height = size.y;
  const ctx = canvas.getContext("2d")!;
  const spawn = () => ({
    x: Math.random() * size.x,
    y: Math.random() * size.y,
    life: 8 + Math.random() * 38,
  });
  const dots = Array.from({ length: Math.min(3200, Math.floor((size.x * size.y) / 530)) }, spawn);
  let raf = 0,
    last = 0;
  const draw = (now: number) => {
    if (motion) raf = requestAnimationFrame(draw);
    if (now - last < 32) return;
    last = now;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0,0,0,.145)";
    ctx.fillRect(0, 0, size.x, size.y);
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = motion ? "rgba(218,248,255,.58)" : "rgba(218,248,255,.75)";
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    dots.forEach((p, i) => {
      const v = interpolate(grid, p.x / size.x, p.y / size.y);
      if (!v || p.life-- <= 0) {
        dots[i] = spawn();
        return;
      }
      const speed = Math.hypot(v.u, v.v);
      if (speed < 0.2) return;
      const factor = (Math.min(5, 0.4 + speed * 0.12) / speed) * (motion ? 1 : 5);
      ctx.moveTo(p.x, p.y);
      p.x += v.u * factor;
      p.y += v.v * factor;
      ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  };
  draw(40);
  return () => {
    cancelAnimationFrame(raf);
    canvas.remove();
  };
}

export function useMapClock() {
  const minute = () => Math.floor(Date.now() / 60000) * 60000;
  const [now, setNow] = useState(minute);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(minute()), 10000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export function useRegion(
  mapRef: RefObject<L.Map | null>,
  layer: RegionLayer | null,
  time: number,
  city: City
) {
  const [state, setState] = useState<State>({ loading: true });
  const reduced = useAppStore((s) => s.settings.reducedMotion);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !layer) return;
    let delay = 0;
    let controller: AbortController | undefined;
    const refresh = () => {
      window.clearTimeout(delay);
      controller?.abort();
      setState({ loading: true });
      delay = window.setTimeout(async () => {
        const zoom = map.getZoom();
        const size = map.getSize().multiplyBy(1.18).round();
        if (!size.x || !size.y) return;
        const origin = map.project(map.getCenter(), zoom).subtract(size.divideBy(2)).round();
        const points = Array.from({ length: SIDE * SIDE }, (_, i) =>
          map
            .unproject(
              origin.add([
                (size.x * (i % SIDE)) / (SIDE - 1),
                (size.y * Math.floor(i / SIDE)) / (SIDE - 1),
              ]),
              zoom
            )
            .wrap()
        );
        points.push(L.latLng(city.latitude, city.longitude));
        controller = new AbortController();
        const { signal } = controller;
        try {
          const data = await loadRegion(points, layer === "airQuality", signal);
          if (
            !sampleAtTime(data, layer, Date.now())
              .slice(0, SIDE * SIDE)
              .some(Boolean)
          ) {
            throw new Error("No regional readings available here.");
          }
          if (!signal.aborted)
            setState({ loading: false, field: { data, layer, origin, size, zoom } });
        } catch (e) {
          if (!signal.aborted)
            setState({
              loading: false,
              error: e instanceof Error ? e.message : "Forecast unavailable",
            });
        }
      }, 380);
    };
    refresh();
    map.on("moveend resize", refresh);
    const interval = window.setInterval(refresh, 600000);
    return () => {
      map.off("moveend resize", refresh);
      window.clearInterval(interval);
      window.clearTimeout(delay);
      controller?.abort();
    };
  }, [mapRef, layer, city.id, city.latitude, city.longitude, city.name]);
  const history = useRef<LastFrame | undefined>(undefined);
  const field = layer && state.field?.layer === layer ? state.field : undefined;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !field) return;
    const prefers = window.matchMedia("(prefers-reduced-motion: reduce)");
    let clear: (() => void) | undefined;
    const update = () => {
      clear?.();
      clear = drawField(map, field, time, !reduced && !prefers.matches, history);
    };
    update();
    prefers.addEventListener("change", update);
    return () => {
      clear?.();
      prefers.removeEventListener("change", update);
    };
  }, [field, time, mapRef, reduced]);
  const missing =
    field &&
    !sampleAtTime(field.data, field.layer, time)
      .slice(0, SIDE * SIDE)
      .some(Boolean);
  return { field, loading: state.loading, error: missing ? "No data for this time." : state.error };
}
