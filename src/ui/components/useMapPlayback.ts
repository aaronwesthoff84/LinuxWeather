import L from "leaflet";
import { createRadarBlend } from "./radarBlend";
import type { MotionTexture } from "../../services/radarHistory";
import { useEffect, useRef, useState, type RefObject } from "react";

import { ScanCache, goesUrl, satelliteStep, satelliteZoom } from "../../services/goesService";
import { radarSourceZoom } from "../../services/radarMotion";
import { mosaic } from "./radarTiles";
import { nextOffset, radarStep } from "../../services/mapTimeline";
import type { RadarFrame } from "../../services/radarService";

type Step = NonNullable<ReturnType<typeof satelliteStep>>;
type View = { zoom: number; size: L.Point; origin: L.Point };
type Status = {
  key: string;
  waiting: boolean;
  failed?: boolean;
  partial?: boolean;
  enlarged?: boolean;
  visible?: Step;
};

function viewport(map: L.Map, radar: boolean, old?: View): View {
  const bounds = map.getSize();
  const zoom = radar
    ? radarSourceZoom(map.getZoom(), bounds.x, bounds.y)
    : satelliteZoom(map.getCenter().lat, map.getZoom(), bounds.x, bounds.y);
  const center = map.project(map.getCenter(), zoom);
  const half = bounds.multiplyBy(map.getZoomScale(zoom, map.getZoom()) / 2).ceil();
  if (old?.zoom === zoom) {
    const at = center.subtract(old.origin);
    if (
      at.x >= half.x &&
      at.y >= half.y &&
      at.x + half.x <= old.size.x &&
      at.y + half.y <= old.size.y
    )
      return old;
  }
  const margin = half.add([96, 96]);
  return { zoom, origin: center.subtract(margin).round(), size: margin.multiplyBy(2) };
}

async function readImage(frame: RadarFrame, view: View, signal: AbortSignal) {
  const { zoom, origin, size } = view;
  if (!frame.goes)
    return mosaic(
      frame.tileUrlTemplate,
      zoom,
      origin,
      size,
      AbortSignal.any([signal, AbortSignal.timeout(10000)])
    );
  const response = await fetch(goesUrl(frame.tileUrlTemplate, zoom, origin, size), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) throw new Error("Satellite scan unavailable");
  const bitmap = await createImageBitmap(await response.blob());
  try {
    signal.throwIfAborted();
    if (bitmap.width !== size.x || bitmap.height !== size.y)
      throw new Error("Incorrect satellite bounds");
    const canvas = document.createElement("canvas");
    canvas.width = size.x;
    canvas.height = size.y;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    const image = ctx.getImageData(0, 0, size.x, size.y);
    if (!image.data.some((v, i) => i % 4 === 3 && v)) throw new Error("Outside satellite coverage");
    return image;
  } finally {
    bitmap.close();
  }
}

// Load scans sequentially even when buffering two historical steps. Forecast
// generation can require two source images for its first motion estimate.
function createRenderer(map: L.Map, radar: boolean, report: (status: Status) => void) {
  const pane = L.DomUtil.create(
    "div",
    radar ? "radar-frames leaflet-zoom-hide" : "satellite-frames leaflet-zoom-hide",
    map.getPanes().overlayPane
  );
  let view = viewport(map, radar),
    cache = new ScanCache();
  let worker: Worker | undefined,
    motionKey = "";
  let job: { key: string; controller: AbortController; promise: Promise<ImageData> } | undefined;
  let active: HTMLCanvasElement | undefined, retiring: HTMLCanvasElement | undefined;
  let visible: Step | undefined;
  let version = 0,
    timer = 0,
    fade = 0;
  const transitionMs = 900;
  let gpu: ReturnType<typeof createRadarBlend>;
  let triedGpu = false;
  type Tween = {
    worker: Worker;
    from: string;
    to: string;
    ready: boolean;
    texture?: MotionTexture;
    older: ImageData;
  };
  let prepared: Tween | undefined;
  let finishMotion: (() => void) | undefined;
  function prepareHistory(from: Step, to: Step, older: ImageData, newer: ImageData) {
    const delta = to.scan.timestamp - from.scan.timestamp;
    if (
      !radar ||
      !animate ||
      from.previous ||
      to.previous ||
      from.scan.forecast ||
      to.scan.forecast ||
      delta <= 0 ||
      delta > 15 * 60000 ||
      visible?.key !== from.key ||
      prepared?.to === to.key
    )
      return;
    prepared?.worker.terminate();
    const worker = new Worker(new URL("../../services/history.worker.ts", import.meta.url), {
      type: "module",
    });
    if (!triedGpu) {
      triedGpu = true;
      gpu = createRadarBlend();
    }
    const tween: Tween = { worker, from: from.key, to: to.key, ready: false, older };
    prepared = tween;
    worker.onmessage = ({ data }) => {
      tween.ready = data.ready;
      tween.texture = data.texture;
      if (data.texture) worker.terminate();
    };
    worker.postMessage({
      older,
      newer,
      gpu: gpu?.available() ?? false,
      radius: Math.max(2, Math.round(12 * 2 ** (view.zoom - 7))),
    });
  }
  function playHistory(
    tween: Tween,
    canvas: HTMLCanvasElement,
    old: HTMLCanvasElement,
    image: ImageData
  ) {
    const start = performance.now(),
      ctx = canvas.getContext("2d")!;
    let raf = 0;
    const finish = () => {
      gpu?.canvas.remove();
      canvas.style.visibility = "";
      cancelAnimationFrame(raf);
      tween.worker.terminate();
      ctx.putImageData(image, 0, 0);
      finishMotion = undefined;
    };
    finishMotion = finish;
    if (tween.texture && gpu) {
      const renderer = gpu;
      if (!renderer.prepare(tween.older, image, tween.texture)) return;
      const surface = renderer.canvas;
      surface.dataset.scan = tween.to;
      surface.dataset.interpolated = "true";
      position(surface);
      pane.appendChild(surface);
      canvas.getAnimations().forEach((a) => a.cancel());
      canvas.style.visibility = "hidden";
      old.remove();
      const draw = (timestamp: number) => {
        const t = Math.max(0, (timestamp - start) / transitionMs);
        if (t >= 1 || !renderer.available()) {
          finish();
          return;
        }
        renderer.draw(t);
        raf = requestAnimationFrame(draw);
      };
      draw(start);
      return;
    }
    const tick = () => {
      const t = (performance.now() - start) / transitionMs;
      if (t >= 1) {
        finish();
        return;
      }
      tween.worker.postMessage(t);
    };
    tween.worker.onmessage = ({ data }) => {
      if (!data.pixels || canvas !== active) return;
      if (performance.now() - start >= transitionMs) {
        finish();
        return;
      }
      canvas.getAnimations().forEach((a) => a.cancel());
      ctx.putImageData(new ImageData(data.pixels, canvas.width, canvas.height), 0, 0);
      old.remove();
      canvas.dataset.interpolated = "true";
      raf = requestAnimationFrame(tick);
    };
    tween.worker.onerror = finish;
    tick();
  }
  const clear = () => {
    prepared?.worker.terminate();
    prepared = undefined;
    finishMotion?.();
    job?.controller.abort();
    job = undefined;
    worker?.terminate();
    worker = undefined;
    active?.remove();
    retiring?.remove();
    active = undefined;
    visible = undefined;
    window.clearTimeout(fade);
  };
  const prepare = async (step: Step, signal: AbortSignal) => {
    const read = async (f: RadarFrame) => {
      const key = String(f.timestamp);
      const cached = cache.get(key);
      if (cached) return cached;
      const image = await readImage(f, view, signal);
      signal.throwIfAborted();
      cache.put(key, image);
      return image;
    };
    if (!step.previous) return read(step.scan);
    const key = step.previous.timestamp + "/" + step.scan.timestamp;
    if (!worker || motionKey !== key) {
      const [older, image] = await Promise.all([read(step.previous), read(step.scan)]);
      signal.throwIfAborted();
      worker?.terminate();
      worker = new Worker(new URL("../../services/radar.worker.ts", import.meta.url), {
        type: "module",
      });
      motionKey = key;
      worker.postMessage({
        older,
        image,
        infrared: !radar,
        radius: Math.max(2, Math.round((radar ? 24 : 30) * 2 ** (view.zoom - 7))),
      });
    }
    const engine = worker;
    const projected = await new Promise<ImageData>((resolve, reject) => {
      const fail = () => {
        engine.terminate();
        worker = undefined;
        reject(new Error("Motion unavailable"));
      };
      const timeout = window.setTimeout(fail, 8000);
      const cancel = () => {
        window.clearTimeout(timeout);
        fail();
      };
      signal.addEventListener("abort", cancel, { once: true });
      engine.onerror = () => {
        window.clearTimeout(timeout);
        signal.removeEventListener("abort", cancel);
        fail();
      };
      engine.onmessage = ({ data }) => {
        window.clearTimeout(timeout);
        signal.removeEventListener("abort", cancel);
        if (data.unsupported) fail();
        else resolve(new ImageData(data.pixels, view.size.x, view.size.y));
      };
      engine.postMessage(step.ratio);
    });
    signal.throwIfAborted();
    cache.put(step.key, projected);
    return projected;
  };
  function load(step: Step) {
    if (job?.key === step.key) return job.promise;
    job?.controller.abort();
    const controller = new AbortController();
    const promise = prepare(step, controller.signal)
      .catch((error) => {
        controller.abort();
        throw error;
      })
      .finally(() => {
        if (job?.controller === controller) job = undefined;
      });
    job = { key: step.key, controller, promise };
    return promise;
  }
  function position(canvas: HTMLCanvasElement) {
    const scale = map.getZoomScale(map.getZoom(), view.zoom);
    canvas.style.width = view.size.x * scale + "px";
    canvas.style.height = view.size.y * scale + "px";
    L.DomUtil.setPosition(canvas, map.latLngToLayerPoint(map.unproject(view.origin, view.zoom)));
  }
  // Keep the infrared samples untouched for motion estimation. For display,
  // map colder returns to brighter, more opaque clouds over the colored basemap.
  function cloudDisplay(image: ImageData) {
    const out = new ImageData(image.width, image.height);
    for (let i = 0; i < out.data.length; i += 4) {
      const t = Math.min(1, Math.max(0, (image.data[i]! - 100) / 112));
      out.data[i] = 100 + 155 * t;
      out.data[i + 1] = 171 + 84 * t;
      out.data[i + 2] = 235 + 20 * t;
      out.data[i + 3] = image.data[i + 3]! * (0.06 + 0.94 * t);
    }
    return out;
  }
  function paint(image: ImageData, step: Step, animate: boolean) {
    if (visible?.key === step.key && active) {
      if (!animate) {
        retiring?.remove();
        active.getAnimations().forEach((animation) => animation.cancel());
      }
      position(active);
      if (gpu?.canvas.isConnected) position(gpu.canvas);
      return;
    }
    finishMotion?.();
    const tween = prepared;
    prepared = undefined;
    const interpolate =
      animate && tween?.ready && tween.from === visible?.key && tween.to === step.key;
    if (!interpolate) tween?.worker.terminate();
    const canvas = document.createElement("canvas");
    canvas.className = radar ? "radar-scan" : "satellite-scan";
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.dataset.scan = step.key;
    canvas.getContext("2d")!.putImageData(radar ? image : cloudDisplay(image), 0, 0);
    position(canvas);
    window.clearTimeout(fade);
    retiring?.remove();
    retiring = active;
    active = canvas;
    visible = step;
    pane.appendChild(canvas);
    if (retiring && animate) {
      // Rain tiles have transparent pixels. Blend both premultiplied frames
      // in an isolated pane so fading echoes don't disappear at the last tick.
      const options: KeyframeAnimationOptions = {
        duration: transitionMs,
        easing: "linear",
        fill: "forwards",
      };
      retiring.animate([{ opacity: 1 }, { opacity: 0 }], options);
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], options);
      if (interpolate && tween) playHistory(tween, canvas, retiring, image);
      fade = window.setTimeout(() => {
        finishMotion?.();
        retiring?.remove();
      }, transitionMs + 10);
    } else retiring?.remove();
  }
  let current: Step | undefined,
    next: Step | undefined,
    following: Step | undefined,
    animate = false;
  function render() {
    const token = ++version;
    window.clearTimeout(timer);
    const step = current;
    if (!step) {
      clear();
      return;
    }
    const area = viewport(map, radar, view);
    if (area !== view) {
      clear();
      cache = new ScanCache();
      view = area;
    }
    if (active) position(active);
    const enlarged = map.getZoom() > view.zoom;
    const ready = (image: ImageData) => {
      if (token !== version) return;
      // Ignore the padded border used for advection outside the visible area.
      const center = map.project(map.getCenter(), view.zoom).subtract(view.origin);
      const half = map.getSize().multiplyBy(map.getZoomScale(view.zoom, map.getZoom()) / 2);
      const start = center.subtract(half).floor(),
        end = center.add(half).ceil();
      let partial = false,
        covered = radar; // Clear radar pixels are valid observations of dry weather.
      if (!radar)
        for (let y = start.y; y < end.y; y += 3) {
          for (let x = start.x; x < end.x; x += 3) {
            if (image.data[(y * image.width + x) * 4 + 3]) covered = true;
            else partial = true;
            if (partial && covered) break;
          }
          if (partial && covered) break;
        }
      if (!covered) {
        clear();
        report({ key: step.key, waiting: false, failed: true });
        return;
      }
      paint(image, step, animate);
      report({ key: step.key, visible, waiting: false, partial, enlarged });
      const ahead = next;
      if (ahead) {
        const cached = cache.get(ahead.key);
        const prepare = (newer: ImageData) => {
          if (token !== version) return;
          prepareHistory(step, ahead, image, newer);
          if (following && !cache.get(following.key)) void load(following).catch(() => {});
        };
        if (cached) prepare(cached);
        else
          void load(ahead)
            .then(prepare)
            .catch(() => {});
      }
    };
    const hit = cache.get(step.key);
    if (hit) {
      ready(hit);
      return;
    }
    if (job && job.key !== step.key) job.controller.abort();
    report({ key: step.key, visible, waiting: true, enlarged });
    timer = window.setTimeout(
      () =>
        load(step)
          .then(ready)
          .catch(() => {
            if (token !== version) return;
            if (!radar) clear();
            report({ key: step.key, visible, waiting: false, failed: true });
            if (radar && !next) timer = window.setTimeout(render, 15000);
          }),
      job?.key === step.key || next ? 0 : 120
    );
  }
  map.on("moveend resize", render);
  return {
    show(step: Step | undefined, ahead: Step | undefined, transition: boolean, extra?: Step) {
      current = step;
      next = ahead;
      following = extra;
      animate = transition;
      if (!transition) {
        prepared?.worker.terminate();
        prepared = undefined;
        finishMotion?.();
      }
      if (!ahead && job && job.key !== step?.key) job.controller.abort();
      render();
    },
    destroy() {
      version++;
      window.clearTimeout(timer);
      map.off("moveend resize", render);
      pane.remove();
      clear();
      gpu?.dispose();
    },
  };
}

export function useMapPlayback(
  mapRef: RefObject<L.Map | null>,
  frames: RadarFrame[],
  mode: "radar" | "satellite" | null,
  now: number,
  offset: number,
  playing: boolean,
  reduced: boolean,
  city: string
) {
  const stepFor = mode === "radar" ? radarStep : satelliteStep;
  const [status, setStatus] = useState<Status>();
  const renderer = useRef<ReturnType<typeof createRenderer> | null>(null);
  useEffect(() => {
    if (!mode || !mapRef.current) return;
    const layer = createRenderer(mapRef.current, mode === "radar", setStatus);
    renderer.current = layer;
    return () => {
      layer.destroy();
      renderer.current = null;
    };
  }, [mapRef, mode, city]);
  useEffect(() => {
    renderer.current?.show(
      stepFor(frames, now, offset),
      playing ? stepFor(frames, now, nextOffset(offset)) : undefined,
      playing && !reduced && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      playing && mode === "radar" && offset <= -20
        ? radarStep(frames, now, nextOffset(nextOffset(offset)))
        : undefined
    );
  }, [frames, now, offset, playing, reduced, stepFor, mode, city]);
  const step = mode ? stepFor(frames, now, offset) : undefined;
  if (!step) return;
  return status?.key === step.key
    ? status
    : { key: step.key, waiting: true, visible: status?.visible };
}
