import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { City } from "../../data/types";
import { getRadarBundle, getSatelliteBundle, type RadarFrame } from "../../services/radarService";
import { useAppStore } from "../../store/useAppStore";
import { Icon } from "./Icon";

interface Props {
  city: City;
  surface: string;
  /** When true, the animation timer is stopped. */
  paused?: boolean;
}

const FRAME_INTERVAL_MS = 500;
const ACTIVE_OPACITY = 0.7;

const RAINVIEWER_MAX_NATIVE_ZOOM = 7;

export function RadarMap({ city, surface, paused = false }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<(L.TileLayer | null)[]>([]);
  const tickRef = useRef<number | null>(null);

  const radarLayer = useAppStore((s) => s.settings.radarLayer);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fallbackWarning, setFallbackWarning] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(7);
  const [isPlaying, setIsPlaying] = useState(true);

  // 1. Build / refresh the Leaflet map whenever the selected city changes.
  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [city.latitude, city.longitude],
      zoom: 7,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
    });
    mapRef.current = map;

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> · Radar © <a href="https://rainviewer.com">RainViewer</a>',
      maxZoom: 11,
      minZoom: 4,
      className: "osm-base",
    }).addTo(map);

    map.on("zoomend", () => setZoom(map.getZoom()));
    setZoom(map.getZoom());

    L.control.zoom({ position: "topright" }).addTo(map);
    L.circleMarker([city.latitude, city.longitude], {
      radius: 6,
      color: "#fff",
      fillColor: "#ffd65a",
      fillOpacity: 1,
      weight: 2,
    })
      .addTo(map)
      .bindTooltip(city.name, { permanent: false, direction: "top" });

    const ro =
      typeof ResizeObserver !== "undefined" && containerRef.current
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);

    return () => {
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = [];
    };
  }, [city.id, city.latitude, city.longitude, city.name]);

  // 2. Fetch radar/satellite frames once on mount (and again every 10 minutes or when layer type changes).
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        setFallbackWarning(null);
        let bundle;
        if (radarLayer === "satellite") {
          try {
            bundle = await getSatelliteBundle({ size: 256 });
          } catch (_satErr) {
            if (active) {
              setFallbackWarning("Satellite data unavailable for this region. Falling back to precipitation.");
              bundle = await getRadarBundle({ size: 256, color: 2 });
            } else {
              return;
            }
          }
        } else {
          bundle = await getRadarBundle({ size: 256, color: 2 });
        }
        if (!active) return;
        setFrames(bundle.frames);
        setIndex(bundle.defaultIndex);
        setError(null);
      } catch (e) {
        if (active) setError((e as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    const refresh = window.setInterval(load, 10 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(refresh);
    };
  }, [radarLayer, city.id]);

  // 3. Whenever frames change, clear old tile layers and prepare lazy slots.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const layer of layersRef.current) {
      if (layer) map.removeLayer(layer);
    }
    layersRef.current = frames.map(() => null);
  }, [frames]);

  // 4. Lazily mount the active frame (and 1 frame ahead) to avoid RainViewer 429 cutoffs.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || frames.length === 0) return;

    const ensureLayer = (frameIdx: number) => {
      const f = frames[frameIdx];
      if (!f || layersRef.current[frameIdx]) return;
      const layer = L.tileLayer(f.tileUrlTemplate, {
        opacity: 0,
        zIndex: 5,
        maxNativeZoom: RAINVIEWER_MAX_NATIVE_ZOOM,
        maxZoom: 11,
        minZoom: 4,
        updateWhenIdle: true,
        updateWhenZooming: false,
        keepBuffer: 2,
      });
      layer.addTo(map);
      layersRef.current[frameIdx] = layer;
    };

    ensureLayer(index);
    if (frames.length > 1) {
      ensureLayer((index + 1) % frames.length);
    }

    layersRef.current.forEach((layer, i) => {
      if (layer) layer.setOpacity(i === index ? ACTIVE_OPACITY : 0);
    });
  }, [index, frames]);

  // 5. Playback loop — respects paused prop and local Play/Pause toggle.
  useEffect(() => {
    if (paused || !isPlaying || frames.length <= 1) return;
    tickRef.current = window.setInterval(() => {
      setIndex((i) => (i + 1) % frames.length);
    }, FRAME_INTERVAL_MS);
    return () => {
      if (tickRef.current !== null) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
  }, [paused, isPlaying, frames.length]);

  // Handle Fullscreen resize
  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
    setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 50);
  };

  const currentFrame = frames[index];
  const label = useMemo(() => {
    if (!currentFrame) return "—";
    if (radarLayer === "satellite" && frames.length === 1) {
      return "Live GOES IR";
    }
    const d = new Date(currentFrame.timestamp);
    const time = d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
    return currentFrame.forecast ? `${time} (forecast)` : time;
  }, [currentFrame, radarLayer, frames.length]);

  const content = (
    <>
      <div className="card-header-bar">
        <div className="card-caption">
          <Icon name="radar" size={13} />{" "}
          {radarLayer === "satellite" ? "Satellite Infrared" : "Precipitation Radar"}
        </div>
        <div className="radar-toggles">
          <button
            className={`radar-toggle-btn ${radarLayer === "precipitation" ? "active" : ""}`}
            onClick={() => updateSettings({ radarLayer: "precipitation" })}
          >
            Radar
          </button>
          <button
            className={`radar-toggle-btn ${radarLayer === "satellite" ? "active" : ""}`}
            onClick={() => updateSettings({ radarLayer: "satellite" })}
          >
            Satellite
          </button>
          <button className="radar-toggle-btn" onClick={toggleFullscreen}>
            {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </button>
        </div>
      </div>
      {fallbackWarning && (
        <div className="radar-notice radar-notice--warn">
          ⚠️ {fallbackWarning}
        </div>
      )}
      {zoom > RAINVIEWER_MAX_NATIVE_ZOOM && (
        <div className="radar-notice">
          Radar resolution is capped at zoom {RAINVIEWER_MAX_NATIVE_ZOOM} (RainViewer free tier); overlay is scaled.
        </div>
      )}
      <div className="radar-map-wrap">
        <div ref={containerRef} className="radar-map" />
        {loading && frames.length === 0 && <div className="radar-loading">Loading map…</div>}
        {error && <div className="radar-error">{error}</div>}
      </div>
      <div className="radar-controls">
        {frames.length > 1 && (
          <>
            <button
              type="button"
              className="radar-btn"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? "Pause radar playback" : "Play radar playback"}
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? "❚❚" : "▶"}
            </button>
            <input
              type="range"
              min={0}
              max={frames.length - 1}
              value={index}
              onChange={(e) => {
                setIsPlaying(false);
                setIndex(Number(e.target.value));
              }}
              className="radar-scrub"
            />
          </>
        )}
        <span className="radar-time">{label}</span>
      </div>
    </>
  );

  if (isFullscreen) {
    return (
      <section className="radar-fullscreen-overlay">
        {content}
      </section>
    );
  }

  return (
    <section className="card radar fade-in" style={{ backgroundColor: surface }}>
      {content}
    </section>
  );
}
