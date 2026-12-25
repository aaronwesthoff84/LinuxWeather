import { useAppStore } from "../../store/useAppStore";
import { SeriesChart } from "./ForecastCharts";
import { forecastDayHours } from "../../services/weatherService";
import { hourLabel } from "../../utils/format";
import { useEffect, useState } from "react";
import type { City, NormalizedWeather } from "../../data/types";
import { localClock } from "../../services/astronomyService";
import { loadClimate, loadHourlyClimate, type climateSummary } from "../../services/climateService";
import { degrees, formatPrecipitation } from "../../services/unitService";

interface Props {
  city: City;
  weather: NormalizedWeather;
}

export function Averages({ city, weather }: Props) {
  const rainUnit = useAppStore((s) => s.settings.rainUnit);
  const rainText = (mm: number) => formatPrecipitation(mm, rainUnit);
  const day = weather.daily[0];
  const date = new Date(localClock(weather.timezone)(new Date(weather.current.time)))
    .toISOString()
    .slice(0, 10);
  const [ranges, setRanges] = useState<Awaited<ReturnType<typeof loadHourlyClimate>> | null>(null);
  const [data, setData] = useState<ReturnType<typeof climateSummary> | null>(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const [rain, setRain] = useState(false);
  useEffect(() => {
    let active = true;
    loadHourlyClimate(city.latitude, city.longitude, date).then(
      (values) => {
        if (active) setRanges(values);
      },
      () => {
        if (active) setRanges([]);
      }
    );
    loadClimate(city.latitude, city.longitude, date).then(
      (result) => {
        if (active) setData(result);
      },
      () => {
        if (active) setError(true);
      }
    );
    return () => {
      active = false;
    };
  }, [city.latitude, city.longitude, date, attempt]);

  if (error)
    return (
      <div className="ios-modal-card" role="alert">
        Historical data is unavailable for this location.
        <button
          className="btn-retry"
          onClick={() => {
            setError(false);
            retry(attempt + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  if (!data) return <p role="status">Loading historical averages for {city.name}…</p>;

  const hours = forecastDayHours(weather, day?.date);
  const local = localClock(weather.timezone);
  const perHour = hours.map((h) => ranges?.[new Date(local(new Date(h.time))).getUTCHours()]);
  const band = perHour.every((pair): pair is [number, number] => pair != null)
    ? perHour
    : undefined;
  const low = Math.min(...data.months.map((m) => m.low));
  const span = Math.max(1, Math.max(...data.months.map((m) => m.high)) - low);
  const wettest = Math.max(1, ...data.months.map((m) => m.rain));
  const delta = Math.round(weather.todayHigh) - Math.round(data.high);
  const dayLabel = new Date(weather.current.time).toLocaleDateString(undefined, {
    timeZone: weather.timezone,
    month: "long",
    day: "numeric",
  });
  return (
    <>
      <div className="ios-mode-toggle">
        <button
          aria-pressed={!rain}
          className={!rain ? "active" : ""}
          onClick={() => setRain(false)}
        >
          Temperature
        </button>
        <button aria-pressed={rain} className={rain ? "active" : ""} onClick={() => setRain(true)}>
          Precipitation
        </button>
      </div>
      <div className="ios-modal-hero">
        <div className="ios-modal-value">
          {rain
            ? day?.precipitationTotal == null
              ? "—"
              : rainText(day.precipitationTotal)
            : `${delta > 0 ? "+" : ""}${delta}° from average`}
        </div>
        <div className="ios-modal-sub">
          {rain
            ? `Average daily total ${rainText(data.rain)}`
            : `Average high ${degrees(data.high)}`}
        </div>
      </div>
      {!rain && hours.length > 1 && (
        <div>
          <SeriesChart
            values={hours.map((h) => h.temperature)}
            labels={hours.map((h) => hourLabel(h.time, 1, weather.timezone))}
            currentIndex={hours.findIndex((h) => {
              const elapsed = Date.parse(weather.current.time) - Date.parse(h.time);
              return elapsed >= 0 && elapsed < 3600000;
            })}
            title="Temperature"
            band={band}
            color="#5ac8fa"
            unit="°"
          />
          <div className="ios-legend">
            <span>
              <i style={{ background: "#5ac8fa" }} />
              Today
            </span>
            <span>
              <i style={{ background: "#306585" }} />
              {band
                ? "Normal hourly range"
                : ranges
                  ? "Hourly history unavailable"
                  : "Loading hourly history…"}
            </span>
          </div>
        </div>
      )}
      <section className="daily-summary">
        <h3>Summary</h3>
        <p>
          {rain
            ? `On ${dayLabel}, average precipitation in ${city.name} is ${rainText(data.rain)}.`
            : `On ${dayLabel}, the typical range is ${degrees(data.lower)} to ${degrees(data.upper)}. Today’s forecast is ${degrees(weather.todayLow)} to ${degrees(weather.todayHigh)}.`}
        </p>
      </section>
      <section className="daily-summary">
        <h3>Monthly Averages</h3>
        <div className="ios-modal-card">
          {data.months.map((m, i) => (
            <div className="sun-month" key={i}>
              <span>{new Date(2000, i, 1).toLocaleDateString(undefined, { month: "short" })}</span>
              <span>{rain ? "" : degrees(m.low)}</span>
              <div className="range-track">
                <div
                  className="range-fill"
                  style={{
                    left: rain ? 0 : `${(100 * (m.low - low)) / span}%`,
                    width: `${100 * (rain ? m.rain / wettest : (m.high - m.low) / span)}%`,
                  }}
                />
              </div>
              <span>{rain ? rainText(m.rain) : degrees(m.high)}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="daily-summary">
        <h3>{rain ? "About Average Precipitation" : "About the Normal Range"}</h3>
        <p>
          {rain
            ? "Monthly values average the total precipitation in each complete calendar month."
            : "The blue band shows the middle 80% of temperatures at each local hour on this date. The daily range uses the 10th percentile of lows and the 90th percentile of highs. Monthly values average daily lows and highs."}
        </p>
      </section>
      <div className="ios-modal-sub">
        Open-Meteo historical weather · 1970–{Number(date.slice(0, 4)) - 1}
      </div>
    </>
  );
}
