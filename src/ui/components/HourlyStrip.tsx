import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NormalizedWeather } from "../../data/types";
import { labelFor } from "../../data/weatherCodes";
import { upcomingHours, upcomingNowcast } from "../../services/weatherService";
import { degrees, windUnit } from "../../services/unitService";
import { hourLabel, windDirToCompass } from "../../utils/format";
import { Icon } from "./Icon";
import { WeatherIcon } from "./WeatherIcon";

interface Props {
  weather: NormalizedWeather;
  surface: string;
}

export function HourlyStrip({ weather, surface }: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hours = useMemo(() => upcomingHours(weather, 24), [weather]);
  const nowcast = useMemo(() => upcomingNowcast(weather, 8), [weather]);
  const showNowcast = nowcast.some((p) => p.precipProbability > 0);

  const sparklinePoints = useMemo(() => {
    if (hours.length < 2) return null;
    const temps = hours.map((h) => h.temperature);
    const min = Math.min(...temps);
    const max = Math.max(...temps);
    const span = Math.max(1, max - min);
    const w = 100;
    const h = 32;
    return hours
      .map((pt, i) => {
        const x = (i / (hours.length - 1)) * w;
        const y = h - 4 - ((pt.temperature - min) / span) * (h - 8);
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ");
  }, [hours]);

  const [isAtStart, setIsAtStart] = useState(true);
  const [isAtEnd, setIsAtEnd] = useState(false);
  const [selectedHour, setSelectedHour] = useState<typeof hours[0] | null>(null);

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
        {sparklinePoints && (
          <div className="hourly-sparkline" aria-hidden="true">
            <svg viewBox="0 0 100 32" preserveAspectRatio="none">
              <defs>
                <linearGradient id="tempCurveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#7fc4ff" />
                  <stop offset="50%" stopColor="#ffd75e" />
                  <stop offset="100%" stopColor="#ff9f43" />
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
                  onClick={() => setSelectedHour(h)}
                >
                  <span className="h-label">{hourLabel(h.time, i, weather.timezone)}</span>
                  <span className="h-glyph">
                    <WeatherIcon code={h.weatherCode} isDay={h.isDay} size={26} />
                  </span>
                  <span className="h-temp">{degrees(h.temperature)}</span>
                  {h.precipProbability >= 20 && (
                    <span className="h-pop">{h.precipProbability}%</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Hour Detail Bottom Sheet Popup */}
      {selectedHour && (
        <div className="sheet-overlay" onClick={() => setSelectedHour(null)}>
          <div className="sheet fade-in" onClick={(e) => e.stopPropagation()}>
            <div className="hour-detail-content">
              <div className="hour-detail-top">
                <div className="hour-detail-time">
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
                </div>
                <div className="hour-detail-temp-wrap">
                  <span className="hour-detail-glyph">
                    <WeatherIcon code={selectedHour.weatherCode} isDay={selectedHour.isDay} size={40} />
                  </span>
                  <span className="hour-detail-temp">{degrees(selectedHour.temperature)}</span>
                </div>
                <div className="hour-detail-cond">{labelFor(selectedHour.weatherCode)}</div>
              </div>

              <div className="hour-detail-grid">
                <div className="hour-detail-item">
                  <span className="hour-detail-item-label">Feels Like</span>
                  <span className="hour-detail-item-val">{degrees(selectedHour.apparentTemperature)}</span>
                </div>
                <div className="hour-detail-item">
                  <span className="hour-detail-item-label">Precipitation</span>
                  <span className="hour-detail-item-val">{selectedHour.precipProbability}%</span>
                </div>
                <div className="hour-detail-item">
                  <span className="hour-detail-item-label">Humidity</span>
                  <span className="hour-detail-item-val">{selectedHour.humidity}%</span>
                </div>
                <div className="hour-detail-item">
                  <span className="hour-detail-item-label">Wind</span>
                  <span className="hour-detail-item-val">
                    {Math.round(selectedHour.windSpeed)} {windUnit()} {windDirToCompass(selectedHour.windDirection)}
                  </span>
                </div>
              </div>
            </div>
            <button className="close" onClick={() => setSelectedHour(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
