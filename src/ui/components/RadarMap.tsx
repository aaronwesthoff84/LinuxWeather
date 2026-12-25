import { getGoesBundle } from "../../services/goesService";
import { useSatellite } from "./useSatellite";
import { recentScans } from "../../services/radarMotion";
import { useRadarProjection } from "./useRadarProjection";
import { START, END, STEP, closestFrame, nextOffset } from "../../services/mapTimeline";
import { useMapClock, useRegion } from "./useRegion";
import { sampleAtTime, scales, SIDE } from "../../services/regionService";
import { windDirToCompass } from "../../utils/format";
import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { City } from "../../data/types";
import { getRadarBundle, getSatelliteBundle, type RadarFrame } from "../../services/radarService";
import { useAppStore } from "../../store/useAppStore";
import { Icon } from "./Icon";

const layerNames = {
  precipitation: "Precipitation",
  temperature: "Temperature",
  airQuality: "Air Quality",
  wind: "Wind",
  satellite: "Satellite",
} as const;
type Layer = keyof typeof layerNames;
const legendLabels = {
  temperature: [130, 95, 64, 36, 0, -40],
  wind: [75, 50, 32, 18, 8, 0],
  airQuality: [500, 300, 200, 150, 100, 50, 0],
};

function Legend({ layer }: { layer: Layer }) {
  if (layer === "satellite") return null;
  const regional = layer === "precipitation" ? null : layer;
  const ticks = regional ? legendLabels[regional] : [3, 2, 1, 0];
  const min = ticks[ticks.length - 1]!,
    max = ticks[0]!;
  const position = (v: number) => (100 * (v - min)) / (max - min);
  const stops = !regional
    ? "#388fff,#52db89,#ffd53e,#eb4f62,#edbcff"
    : scales[regional].map(([n, hex]) => `${hex} ${position(n)}%`).join(",");
  return (
    <aside className="map-legend">
      <strong>
        {layer === "wind"
          ? "Wind (mph)"
          : layer === "airQuality"
            ? "US AQI"
            : layer === "temperature"
              ? "Temp (°F)"
              : "Precipitation"}
      </strong>
      <div>
        <i style={{ background: `linear-gradient(to top,${stops})` }} />
        {ticks.map((value, i) => (
          <span key={value} style={{ bottom: `${position(value)}%` }}>
            {regional ? value : ["Extreme", "Heavy", "Moderate", "Light"][i]}
          </span>
        ))}
      </div>
    </aside>
  );
}

interface Props {
  city: City;
  timezone: string;
  temperature: number;
  surface: string;
  /** When true, the animation timer is stopped. */
  paused?: boolean;
}

const FRAME_INTERVAL_MS = 900;
const ACTIVE_OPACITY = 0.7;

const RAINVIEWER_MAX_NATIVE_ZOOM = 7;

export function RadarMap({ city, timezone, temperature, surface, paused = false }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const radarLayer = useAppStore((s) => s.settings.radarLayer);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [menu, setMenu] = useState(false);
  const now = useMapClock();
  const [offset, setOffset] = useState(0);
  const target = now + offset * 60000;
  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const untimedSatellite = radarLayer === "satellite" && !!frames[0]?.untimed;
  const index = untimedSatellite ? (offset === 0 ? 0 : -1) : closestFrame(frames, now, offset);
  const regional = radarLayer !== "precipitation" && radarLayer !== "satellite";
  const [loading, setLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(7);
  const [isPlaying, setIsPlaying] = useState(false);

  // 1. Build / refresh the Leaflet map whenever the selected city changes.
  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [city.latitude, city.longitude],
      zoom: 7,
      worldCopyJump: true,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
    });
    mapRef.current = map;

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        'NOAA GOES · Open-Meteo · © <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> · Radar © <a href="https://rainviewer.com">RainViewer</a>',
      maxZoom: 11,
      minZoom: 4,
      className: "osm-base",
    }).addTo(map);

    map.on("zoomend", () => setZoom(map.getZoom()));
    setZoom(map.getZoom());

    L.control.zoom({ position: "topright" }).addTo(map);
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
    };
  }, [city.id, city.latitude, city.longitude, city.name]);

  const { previous, latest } = recentScans(frames, now) ?? {};
  const scans = useMemo(
    () => (previous && latest ? { previous, latest } : undefined),
    [previous, latest]
  );
  const projection = useRadarProjection(
    mapRef,
    radarLayer === "precipitation" && offset > 0 && index < 0 ? scans : undefined,
    target,
    city.id
  );
  const reduced = useAppStore((s) => s.settings.reducedMotion);
  const satellite = useSatellite(
    mapRef,
    frames,
    radarLayer === "satellite" && !!frames[0]?.goes,
    now,
    offset,
    isPlaying && !paused,
    reduced,
    city.id
  );
  const model =
    radarLayer === "satellite" &&
    (satellite?.failed || (!satellite && (index < 0 || frames[index]?.goes))) &&
    (!loading || frames.length > 0);

  const fieldLayer = regional || model ? radarLayer : null;
  const region = useRegion(mapRef, fieldLayer, target, city);
  const point =
    region.field && fieldLayer
      ? sampleAtTime(region.field.data, fieldLayer, target)[SIDE * SIDE]
      : null;
  const reading =
    model && point
      ? Math.round(point.value) + "%<small>cloud</small>"
      : !regional && offset !== 0
        ? ""
        : !regional
          ? `${Math.round(temperature)}°`
          : !point
            ? "—"
            : radarLayer === "airQuality"
              ? `${Math.round(point.value)}<small>AQI</small>`
              : radarLayer === "wind"
                ? `<small>${windDirToCompass((Math.atan2(-point.u, point.v) * 180) / Math.PI + 360)}</small>${Math.round(point.value)}<small>mph</small>`
                : `${Math.round(point.value)}°`;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const marker = L.marker([city.latitude, city.longitude], {
      icon: L.divIcon({
        className: "map-reading",
        iconSize: reading ? [50, 50] : [14, 14],
        html: reading,
      }),
    })
      .addTo(map)
      .bindTooltip(Object.assign(document.createElement("span"), { textContent: city.name }), {
        permanent: false,
        direction: "top",
      });

    return () => {
      marker.remove();
    };
  }, [city.id, city.latitude, city.longitude, city.name, reading]);

  // Keep recent observations during a temporary catalog outage.
  useEffect(() => {
    if (regional) return;
    let active = true;
    const controller = new AbortController();
    let lastScan = 0;
    const load = async () => {
      try {
        setLoading(true);
        const bundle =
          radarLayer === "satellite"
            ? await getGoesBundle(controller.signal).catch((error) => {
                if (!active || Date.now() - lastScan <= 20 * 60000) throw error;
                return getSatelliteBundle({ size: 256 });
              })
            : await getRadarBundle({ size: 256, color: 2 });
        if (active) {
          if (bundle.frames[0]?.goes) lastScan = bundle.frames[bundle.defaultIndex]!.timestamp;
          setFrames(bundle.frames);
        }
      } catch {
        // Retain recent scans if a background refresh fails.
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    const refresh = window.setInterval(load, (radarLayer === "satellite" ? 5 : 10) * 60000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [radarLayer, regional, city.id]);

  // An opacity-zero Leaflet layer still fetches every tile on pan and zoom.
  // Keep just the displayed scan, and skip intermediate frames during fast drags.
  const frame = frames[index];
  const [tileError, setTileError] = useState<RadarFrame>();
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !frame || frame.goes || regional) return;
    const layer = L.tileLayer(frame.tileUrlTemplate, {
      opacity: ACTIVE_OPACITY,
      zIndex: 5,
      maxNativeZoom: RAINVIEWER_MAX_NATIVE_ZOOM,
      maxZoom: 11,
      minZoom: 4,
      updateWhenIdle: true,
      updateWhenZooming: false,
      keepBuffer: 1,
      crossOrigin: radarLayer === "precipitation" ? "anonymous" : false,
    });
    let failed = false;
    layer.on("loading", () => {
      failed = false;
    });
    layer.on("tileerror", () => {
      failed = true;
    });
    layer.on("load", () => setTileError(failed ? frame : undefined));
    const timer = window.setTimeout(() => layer.addTo(map), isPlaying || !offset ? 0 : 150);
    return () => {
      window.clearTimeout(timer);
      layer.remove();
      layer.off();
    };
  }, [frame, regional, radarLayer, city.id, isPlaying, offset]);
  const unavailable = radarLayer === "precipitation" && !frame && !projection.active && !loading;
  useEffect(() => {
    if (
      paused ||
      satellite?.waiting ||
      (!regional && loading && !frames.length) ||
      projection.loading ||
      !isPlaying ||
      (fieldLayer && region.loading)
    )
      return;
    const timer = window.setInterval(() => setOffset(nextOffset), FRAME_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [
    paused,
    satellite?.waiting,
    regional,
    loading,
    frames.length,
    projection.loading,
    isPlaying,
    fieldLayer,
    region.loading,
  ]);

  useEffect(() => {
    if (!isFullscreen && !menu) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (menu) setMenu(false);
        else setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [isFullscreen, menu]);

  // Handle Fullscreen resize
  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
    setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 50);
  };

  const clock = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        timeZone: timezone,
        hour: "numeric",
        minute: "2-digit",
      }),
    [timezone]
  );
  const shown = satellite?.visible;
  const label = clock.format(shown && !shown.previous ? shown.scan.timestamp : target);
  const age = (time: number) => Math.max(0, Math.round((now - time) / 60000)) + " min ago";
  const stale = !!frames[0]?.goes && now - frames[frames.length - 1]!.timestamp > 20 * 60000;
  const details = shown
    ? "NOAA GOES IR · " +
      clock.format(shown.scan.timestamp) +
      " (" +
      age(shown.scan.timestamp) +
      ")" +
      (shown.previous
        ? " · Motion estimated from " +
          clock.format(shown.previous.timestamp) +
          " and " +
          clock.format(shown.scan.timestamp)
        : "")
    : model
      ? "Open-Meteo cloud cover estimate · Satellite imagery unavailable"
      : untimedSatellite
        ? "GOES IR via IEM · Observation time unknown · Retrieved " +
          clock.format(frames[0]!.timestamp)
        : undefined;

  const source = satellite?.waiting
    ? "Buffering"
    : shown
      ? shown.previous
        ? "Projected clouds"
        : "GOES IR"
      : projection.active
        ? "Projected radar"
        : model
          ? "Cloud model"
          : unavailable
            ? "Unavailable"
            : frame?.forecast
              ? "Nowcast"
              : frame
                ? untimedSatellite
                  ? "GOES · untimed"
                  : radarLayer === "satellite"
                    ? "Satellite"
                    : "Radar"
                : offset > 0
                  ? "Forecast"
                  : offset < 0
                    ? "Past"
                    : "Now";
  const seek = (minutes: number) => {
    setIsPlaying(false);
    setOffset(minutes);
  };
  const content = (
    <>
      <div className="card-header-bar">
        <div className="card-caption">
          <Icon name="radar" size={13} /> {layerNames[radarLayer]}
        </div>
        <div
          className="radar-toggles"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false);
          }}
        >
          <button
            className="radar-toggle-btn layers-button"
            aria-expanded={menu}
            aria-label="Map layers"
            onClick={() => setMenu(!menu)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5" />
            </svg>
            {isFullscreen ? layerNames[radarLayer] : "Layers"}
          </button>
          {menu && (
            <div className="layer-menu">
              {(Object.keys(layerNames) as Layer[]).map((layer) => (
                <button
                  key={layer}
                  aria-pressed={layer === radarLayer}
                  onClick={() => {
                    if (layer !== radarLayer) {
                      setFrames([]);
                      seek(0);
                      updateSettings({ radarLayer: layer });
                    }
                    setMenu(false);
                  }}
                >
                  <span>{layer === radarLayer ? "✓" : ""}</span>
                  <Icon
                    name={
                      layer === "temperature"
                        ? "thermometer"
                        : layer === "wind"
                          ? "wind"
                          : layer === "airQuality"
                            ? "leaf"
                            : layer === "precipitation"
                              ? "droplet"
                              : "radar"
                    }
                    size={17}
                  />
                  {layerNames[layer]}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          className="radar-toggle-btn expand"
          aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          onClick={toggleFullscreen}
        >
          {isFullscreen ? "×" : "Fullscreen"}
        </button>
      </div>
      {radarLayer === "precipitation" &&
        (frame || projection.active) &&
        zoom > RAINVIEWER_MAX_NATIVE_ZOOM && (
          <div className="radar-notice">
            Radar resolution is capped at zoom {RAINVIEWER_MAX_NATIVE_ZOOM} (RainViewer free tier);
            overlay is scaled.
          </div>
        )}
      <div className="radar-map-wrap">
        <div ref={containerRef} className="radar-map" />
        {(isFullscreen || regional) && <Legend layer={radarLayer} />}
        {satellite && !model && (satellite.partial || satellite.enlarged) && (
          <div className="radar-tile-warning">
            {[
              satellite.partial ? "Partial satellite coverage" : "",
              satellite.enlarged ? "Enlarged imagery" : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
        )}
        {model && !region.error && (
          <div className="radar-tile-warning">
            {stale ? "Stale satellite scan" : "Satellite unavailable"} · Cloud cover estimate
          </div>
        )}
        {((satellite?.waiting && !shown) ||
          projection.loading ||
          (fieldLayer ? region.loading : loading && frames.length === 0)) && (
          <div className="radar-loading">Loading map…</div>
        )}
        {unavailable && (
          <div className="radar-error">
            Radar unavailable for this time. Try another time or zoom level.
          </div>
        )}
        {frame && tileError === frame && (
          <div className="radar-tile-warning">Some imagery is unavailable</div>
        )}
        {fieldLayer && region.error && <div className="radar-error">{region.error}</div>}
      </div>
      <div className="radar-controls">
        <button
          type="button"
          className="radar-btn"
          onClick={() => setIsPlaying(!isPlaying)}
          aria-label={isPlaying ? "Pause map playback" : "Play map playback"}
        >
          {isPlaying ? "❚❚" : "▶"}
        </button>
        <div className="map-timeline">
          <input
            type="range"
            min={START}
            max={END}
            step={STEP}
            value={offset}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Map time"
            aria-valuetext={source + " " + label}
            className="radar-scrub"
          />
          <div className="map-ticks">
            <span title={clock.format(now + START * 60000)}>−1h 30m</span>
            <button type="button" onClick={() => seek(0)} title={clock.format(now)}>
              Now
            </button>
            <span title={clock.format(now + END * 60000)}>+1h</span>
          </div>
        </div>
        <span
          className="radar-time"
          title={
            details ??
            (projection.active && scans
              ? "Motion estimated from radar through " +
                clock.format(scans.latest.timestamp) +
                " · Does not predict new storms or changes in intensity"
              : frame
                ? "Image time " + clock.format(frame.timestamp)
                : undefined)
          }
        >
          <small>{source}</small>
          {label}
        </span>
      </div>
    </>
  );

  if (isFullscreen) {
    return <section className="radar-fullscreen-overlay">{content}</section>;
  }

  return (
    <section className="card radar fade-in" style={{ backgroundColor: surface }}>
      {content}
    </section>
  );
}
