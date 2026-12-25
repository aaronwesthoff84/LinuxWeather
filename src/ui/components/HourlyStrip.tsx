import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NormalizedWeather } from "../../data/types";
import { labelFor } from "../../data/weatherCodes";
import { upcomingHours, upcomingNowcast } from "../../services/weatherService";
import { degrees, windUnit } from "../../services/unitService";
import { hourLabel, windDirToCompass } from "../../utils/format";
import { Icon } from "./Icon";
import { WeatherIcon } from "./WeatherIcon";

type HourlyMode = "conditions" | "precip" | "wind";

interface Props {
  weather: NormalizedWeather;
  surface: string;
}

export function HourlyStrip({ weather, surface }: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hours = useMemo(() => upcomingHours(weather, 24), [weather]);
  const nowcast = useMemo(() => upcomingNowcast(weather, 8), [weather]);
  const showNowcast = nowcast.some((p) => p.precipProbability > 0);

  const [mode, setMode] = useState<HourlyMode>("conditions");

  const sparklinePoints = useMemo(() => {
    if (hours.length < 2) return null;
    const vals = hours.map((h) =>
      mode === "precip"
        ? h.precipProbability
        : mode === "wind"
        ? h.windSpeed
        : h.temperature
    );
    const min = mode === "precip" || mode === "wind" ? 0 : Math.min(...vals);
    const max = mode === "precip" ? 100 : Math.max(...vals);
    const span = Math.max(1, max - min);
    const w = 100;
    const h = 32;
    return hours
      .map((_pt, i) => {
        const v = vals[i] ?? min;
        const x = (i / (hours.length - 1)) * w;
        const y = h - 4 - ((v - min) / span) * (h - 8);
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ");
  }, [hours, mode]);

  const [isAtStart, setIsAtStart] = useState(true);
  const [isAtEnd, setIsAtEnd] = useState(false);
  const [selectedHour, setSelectedHour] = useState<(typeof hours)[0] | null>(null);

  const checkScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setIsAtStart(track.scrollLeft <= 10);
    setIsAtEnd(track.scrollLeft + track.clientWidth >= track.scrollWidth - 10);
  }, []);

  const firstHourKey = hours[0]?.time;

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    checkScroll();
    const raf = requestAnimationFrame(checkScroll);
    track.addEventListener("scroll", checkScroll);
    window.addEventListener("resize", checkScroll);
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(checkScroll)
        : null;
    ro?.observe(track);
    return () => {
      cancelAnimationFrame(raf);
      track.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
      ro?.disconnect();
    };
  }, [firstHourKey, checkScroll]);

  useEffect(() => {
    if (!selectedHour) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setSelectedHour(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedHour]);

  const scroll = (dir: "left" | "right") => {
    const track = trackRef.current;
    if (!track) return;
    const amount = track.clientWidth * 0.8;
    track.scrollBy({
      left: dir === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  return (
    <>
      <section className="card hourly fade-in" style={{ backgroundColor: surface }}>
        <div className="card-header-bar">
          <div className="card-caption">
            <Icon name="clock" size={13} /> Hourly Forecast
          </div>
          <div className="hourly-header-actions">
            <div className="hourly-mode-toggle" role="tablist" aria-label="Hourly metric">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "conditions"}
                className={mode === "conditions" ? "active" : ""}
                onClick={() => setMode("conditions")}
              >
                Conditions
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "precip"}
                className={mode === "precip" ? "active" : ""}
                onClick={() => setMode("precip")}
              >
                Precip
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "wind"}
                className={mode === "wind" ? "active" : ""}
                onClick={() => setMode("wind")}
              >
                Wind
              </button>
            </div>
            {hours.length > 0 && (
              <div className="hourly-nav">
                <button
                  type="button"
                  className="hourly-nav-btn"
                  onClick={() => scroll("left")}
                  disabled={isAtStart}
                  aria-label="Scroll left"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="hourly-nav-btn"
                  onClick={() => scroll("right")}
                  disabled={isAtEnd}
                  aria-label="Scroll right"
                >
                  ›
                </button>
              </div>
            )}
          </div>
        </div>
        {sparklinePoints && (
          <div className="hourly-sparkline" aria-hidden="true">
            <svg viewBox="0 0 100 32" preserveAspectRatio="none">
              <defs>
                <linearGradient id="tempCurveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop
                    offset="0%"
                    stopColor={mode === "precip" ? "#60a5fa" : mode === "wind" ? "#34d399" : "#7fc4ff"}
                  />
                  <stop
                    offset="50%"
                    stopColor={mode === "precip" ? "#38bdf8" : mode === "wind" ? "#38bdf8" : "#ffd75e"}
                  />
                  <stop
                    offset="100%"
                    stopColor={mode === "precip" ? "#818cf8" : mode === "wind" ? "#a7f3d0" : "#ff9f43"}
                  />
                </linearGradient>
              </defs>
              <polyline
                fill="none"
                stroke="url(#tempCurveGrad)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={sparklinePoints}
              />
            </svg>
          </div>
        )}
        {showNowcast && (
          <div className="nowcast-wrap" aria-label="2-hour precipitation nowcast">
            <div className="nowcast-label">Next 2h Precipitation</div>
            <div className="nowcast-bars">
              {nowcast.map((p, idx) => (
                <div
                  key={p.time}
                  className="nowcast-bar-col"
                  title={`${idx * 15}m: ${p.precipProbability}%`}
                >
                  <div
                    className="nowcast-bar"
                    style={{ height: `${Math.max(4, p.precipProbability)}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="hourly-wrap">
          {hours.length === 0 ? (
            <div className="status inline-status">
              Forecast expired. Refresh to update.
            </div>
          ) : (
            <div className="hourly-track" ref={trackRef}>
              {hours.map((h, i) => (
                <div
                  className="hour-cell hour-cell--interactive"
                  key={h.time}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedHour(h)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedHour(h);
                    }
                  }}
                >
                  <span className="h-label">{hourLabel(h.time, i, weather.timezone)}</span>
                  {mode === "conditions" && (
                    <>
                      <span className="h-glyph">
                        <WeatherIcon code={h.weatherCode} isDay={h.isDay} size={26} />
                      </span>
                      <span className="h-temp">{degrees(h.temperature)}</span>
                      {h.precipProbability >= 20 && (
                        <span className="h-pop">{h.precipProbability}%</span>
                      )}
                    </>
                  )}
                  {mode === "precip" && (
                    <>
                      <span className="h-glyph">
                        <Icon name="droplet" size={18} />
                      </span>
                      <span className="h-temp">{h.precipProbability}%</span>
                    </>
                  )}
                  {mode === "wind" && (
                    <>
                      <span className="h-wind-dir">{windDirToCompass(h.windDirection)}</span>
                      <span className="h-temp">{Math.round(h.windSpeed)}</span>
                      <span className="h-pop">{windUnit()}</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {selectedHour && (
        <div className="sheet-overlay" onClick={() => setSelectedHour(null)}>
          <div
            className="ios-modal ios-modal--compact fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="Hourly Forecast Details"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ios-modal-header">
              <button
                type="button"
                className="ios-modal-close"
                onClick={() => setSelectedHour(null)}
                aria-label="Close"
              >
                ×
              </button>
              <div className="ios-modal-title">
                <Icon name="clock" size={16} />
                <span>
                  {new Date(selectedHour.time).toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                    timeZone: weather.timezone,
                  })}
                  {" · "}
                  {new Date(selectedHour.time).toLocaleTimeString(undefined, {
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: weather.timezone,
                  })}
                </span>
              </div>
              <div className="ios-modal-spacer" />
            </div>

            <div className="ios-modal-scroll">
              <div className="ios-modal-hero ios-modal-hero--center">
                <WeatherIcon
                  code={selectedHour.weatherCode}
                  isDay={selectedHour.isDay}
                  size={56}
                />
                <div className="ios-modal-value">{degrees(selectedHour.temperature)}</div>
                <div className="ios-modal-sub">{labelFor(selectedHour.weatherCode)}</div>
              </div>

              <div className="ios-modal-card">
                <div className="ios-table">
                  <div className="ios-table-row">
                    <span className="ios-table-label">Feels Like</span>
                    <span className="ios-table-val">{degrees(selectedHour.apparentTemperature)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Precipitation Chance</span>
                    <span className="ios-table-val">{selectedHour.precipProbability}%</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Humidity</span>
                    <span className="ios-table-val">{selectedHour.humidity}%</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Wind</span>
                    <span className="ios-table-val">
                      {Math.round(selectedHour.windSpeed)} {windUnit()}{" "}
                      {windDirToCompass(selectedHour.windDirection)}
                    </span>
                  </div>
                  {typeof selectedHour.dewPoint === "number" && (
                    <div className="ios-table-row">
                      <span className="ios-table-label">Dew Point</span>
                      <span className="ios-table-val">{degrees(selectedHour.dewPoint)}</span>
                    </div>
                  )}
                  {typeof selectedHour.cloudCover === "number" && (
                    <div className="ios-table-row">
                      <span className="ios-table-label">Cloud Cover</span>
                      <span className="ios-table-val">{Math.round(selectedHour.cloudCover)}%</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
