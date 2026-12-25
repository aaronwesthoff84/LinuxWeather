import { ForecastTrend } from "./ForecastTrend";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NormalizedWeather } from "../../data/types";
import { labelFor } from "../../data/weatherCodes";
import { upcomingHours, upcomingNowcast } from "../../services/weatherService";
import { degrees, windUnit } from "../../services/unitService";
import { hourLabel, windDirToCompass } from "../../utils/format";
import { Icon } from "./Icon";
import { WeatherIcon } from "./WeatherIcon";

export type HourlyMode = "conditions" | "precip" | "wind";

interface Props {
  weather: NormalizedWeather;
  surface: string;
  mode: HourlyMode;
  onMode: (mode: HourlyMode) => void;
}

export function HourlyStrip({ weather, surface, mode, onMode }: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hours = useMemo(() => upcomingHours(weather, 24), [weather]);
  const nowcast = useMemo(() => upcomingNowcast(weather, 8), [weather]);
  const showNowcast = nowcast.some((p) => p.precipProbability > 0);

  const metrics = {
    conditions: ["Conditions", "Temperature (°F)"],
    precip: ["Precipitation", "Chance (%)"],
    wind: ["Wind", "Speed (mph) · Gusts"],
  } as const;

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
          <div className="metric-heading">
            {metrics[mode][0]}
            <small>{metrics[mode][1]}</small>
          </div>
          <ForecastTrend hours={hours} metric={mode} />
          <div className="hourly-header-actions">
            <div className="hourly-mode-toggle" role="group" aria-label="Forecast metric">
              {(["conditions", "precip", "wind"] as const).map((key) => (
                <button key={key} type="button" aria-label={metrics[key][0]} title={metrics[key][0]}
                  aria-pressed={mode === key} className={mode === key ? "active" : ""}
                  onClick={() => onMode(key)}>
                  {key === "conditions" ? <WeatherIcon code={2} isDay size={24} /> :
                    <Icon name={key === "precip" ? "droplet" : "wind"} size={18} />}
                </button>
              ))}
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
                      <span className="rain-column" aria-hidden="true">
                        <span style={{ height: `${h.precipProbability}%` }} />
                      </span>
                      <span className="h-temp">{h.precipProbability}%</span>
                    </>
                  )}
                  {mode === "wind" && (
                    <>
                      <span className="h-wind-dir">{windDirToCompass(h.windDirection)}</span>
                      <span className="h-temp">{Math.round(h.windSpeed)}</span>
                      <span className="h-pop">
                        {typeof h.windGusts === "number" ? `↑ ${Math.round(h.windGusts)}` : windUnit()}
                      </span>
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
                    <span className="ios-table-val">{selectedHour.humidity == null ? "—" : `${selectedHour.humidity}%`}</span>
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
