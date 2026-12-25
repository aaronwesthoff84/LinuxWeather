import { useAppStore } from "../../store/useAppStore";
import { SeriesChart, BarChart } from "./ForecastCharts";
import { Averages } from "./Averages";
import { ReadingMap } from "./ReadingMap";
import { MoonFacts, SunriseAverages } from "./AstronomyDetails";
import { getTimes, getPosition } from "suncalc";
import { DailyComparison } from "./DailyComparison";
import { fullDayHours, rollingPrecipitation, stats } from "../../services/dailyStats";
import { forecastDayHours } from "../../services/weatherService";
import { useEffect, useMemo, useState } from "react";
import type { City, NormalizedWeather } from "../../data/types";
import type { AirQuality } from "../../services/airQualityService";
import {
  formatDayLength,
  localClock, lunarEvents,
  moonPhase,
} from "../../services/astronomyService";
import { MoonDisc } from "./SkyVisuals";
import {
  degrees, formatPrecipitation, precipitationAmount,
  formatVisibility,
  visibilityNote,
  windUnit,
} from "../../services/unitService";
import {
  clockTime,
  hourLabel,
  humidityNote,
  pressureLabel,
  uvLabel,
  weekdayLabel,
  windDirToCompass,
} from "../../utils/format";
import { Icon, type IconName } from "./Icon";

export type DetailMetric =
  | "averages"
  | "uv"
  | "sunrise"
  | "moon"
  | "wind"
  | "gusts"
  | "precipitation"
  | "feelsLike"
  | "humidity"
  | "visibility"
  | "cloudCover"
  | "pressure"
  | "airQuality";

interface Props {
  city: City;
  metric: DetailMetric;
  weather: NormalizedWeather;
  airQuality?: AirQuality | null;
  onClose: () => void;
}

const META: Record<DetailMetric, { title: string; icon: IconName }> = {
  averages: { title: "Averages", icon: "calendar" },
  uv: { title: "UV Index", icon: "sun" },
  sunrise: { title: "Sunrise & Sunset", icon: "sunrise" },
  moon: { title: "Moon Phase", icon: "moon" },
  wind: { title: "Wind", icon: "wind" },
  gusts: { title: "Wind Gusts", icon: "gust" },
  precipitation: { title: "Precipitation", icon: "droplet" },
  feelsLike: { title: "Conditions & Feels Like", icon: "thermometer" },
  humidity: { title: "Humidity", icon: "droplet" },
  visibility: { title: "Visibility", icon: "eye" },
  cloudCover: { title: "Cloud Cover", icon: "cloud" },
  pressure: { title: "Pressure", icon: "gauge" },
  airQuality: { title: "Air Quality", icon: "leaf" },
};

const BEAUFORT_SCALE = [
  { bft: 0, label: "Calm", range: "< 1 mph", color: "#58d6e8" },
  { bft: 1, label: "Light air", range: "1 - 3 mph", color: "#34d399" },
  { bft: 2, label: "Light breeze", range: "4 - 7 mph", color: "#22c55e" },
  { bft: 3, label: "Gentle breeze", range: "8 - 12 mph", color: "#4ade80" },
  { bft: 4, label: "Moderate breeze", range: "13 - 18 mph", color: "#84cc16" },
  { bft: 5, label: "Fresh breeze", range: "19 - 24 mph", color: "#a3e635" },
  { bft: 6, label: "Strong breeze", range: "25 - 31 mph", color: "#facc15" },
  { bft: 7, label: "High wind", range: "32 - 38 mph", color: "#fbbf24" },
  { bft: 8, label: "Gale", range: "39 - 46 mph", color: "#f97316" },
  { bft: 9, label: "Strong gale", range: "47 - 54 mph", color: "#ea580c" },
  { bft: 10, label: "Storm", range: "55 - 63 mph", color: "#ef4444" },
  { bft: 11, label: "Violent storm", range: "64 - 72 mph", color: "#dc2626" },
  { bft: 12, label: "Hurricane-force", range: "> 72 mph", color: "#be123c" },
];

function MiniMoon({ fraction, size = 20 }: { fraction: number; size?: number }) {
  const f = ((fraction % 1) + 1) % 1;
  const r = size * 0.44;
  const c = size / 2;
  const rx = Math.abs(Math.cos(f * 2 * Math.PI)) * r;
  const waxing = f <= 0.5;
  const moreThanHalf = f > 0.25 && f < 0.75;
  const d = `M ${c} ${c - r} A ${r} ${r} 0 0 ${waxing ? 1 : 0} ${c} ${c + r} A ${rx.toFixed(
    2
  )} ${r} 0 0 ${waxing ? (moreThanHalf ? 1 : 0) : moreThanHalf ? 0 : 1} ${c} ${c - r} Z`;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={c} cy={c} r={r} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" strokeWidth="0.7" />
      {f > 0.02 && f < 0.98 && <path d={d} fill="#e6ecf7" />}
      {f >= 0.48 && f <= 0.52 && <circle cx={c} cy={c} r={r} fill="#eef3fb" />}
    </svg>
  );
}

export function DetailModal({ city, metric, weather, airQuality, onClose }: Props) {
  const rainUnit = useAppStore((s) => s.settings.rainUnit);
  const [tempMode, setTempMode] = useState<"actual" | "feelsLike">("feelsLike");
  const updateSettings = useAppStore((s) => s.updateSettings);
  const rainValue = (mm: number) => precipitationAmount(mm, rainUnit);
  const rainText = (mm?: number | null) => formatPrecipitation(mm, rainUnit);
  const [dayIndex, setDayIndex] = useState(0);
  const days = weather.daily.slice(0, 7);
  const day = days[dayIndex] ?? days[0];

  const hours = forecastDayHours(weather, day?.date);
  const currentTime = Date.parse(weather.current.time);
  const currentIndex = hours.findIndex((h) => {
    const elapsed = currentTime - Date.parse(h.time);
    return elapsed >= 0 && elapsed < 3_600_000;
  });
  const dateLabel = (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleDateString(undefined, { ...options, timeZone: weather.timezone });
  const hourLabels = hours.map((h) => hourLabel(h.time, 1, weather.timezone));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const { current, daily } = weather;
  const today = daily[0];
  const meta = META[metric];
  const [moonOffset,setMoonOffset] = useState(0);
  const moonTime = new Date(currentTime + moonOffset * 3600000);
  const moon = moonPhase(moonTime);
  const moonLabel = moonTime.toLocaleString(undefined, {
    timeZone: weather.timezone, weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",
  });
  const nextPhases = useMemo(() => metric === "moon"
    ? lunarEvents(currentTime, currentTime+32*86400000).slice(0,2) : [], [metric,currentTime]);

  const [monthOffset, setMonthOffset] = useState(0);
  const calendarDays = useMemo(() => {
    const now = new Date(localClock(weather.timezone)(new Date(current.time)));
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthOffset, 1));
    const year = start.getUTCFullYear();
    const month = start.getUTCMonth();
    const first = new Date(Date.UTC(year, month, 1));
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const leadingBlanks = first.getUTCDay();
    const monthName = first.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    const cells: Array<{ day: number; fraction: number; isToday: boolean } | null> = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(Date.UTC(year, month, d, 12, 0));
      cells.push({
        day: d,
        fraction: moonPhase(date).fraction,
        isToday: monthOffset === 0 && d === now.getUTCDate(),
      });
    }
    const local = localClock(weather.timezone);
    const events = metric === "moon"
      ? lunarEvents(Date.UTC(year,month,0), Date.UTC(year,month+1,2))
          .filter((e) => new Date(local(new Date(e.time))).getUTCMonth() === month)
      : [];
    return { monthName, cells, events };
  }, [current.time, weather.timezone, monthOffset, metric]);

  const phaseDate = (ms:number) => new Date(ms).toLocaleString(undefined, {
    timeZone:weather.timezone, month:"short",day:"numeric",hour:"numeric",minute:"2-digit",
  });

  const uvGuidance = (uv: number) => {
    if (uv >= 8) return "Minimize sun exposure between 10 AM and 4 PM. Use SPF 30+, hat, and sunglasses.";
    if (uv >= 6) return "High UV levels. Seek shade during midday and apply SPF 30+ sunscreen.";
    if (uv >= 3) return "Moderate UV levels. Wear sunglasses and apply sunscreen for extended outdoor time.";
    return "Low UV levels. Minimal protection needed for most people.";
  };

  const aqiGuidance = (aqi: number) => {
    if (aqi <= 50) return "Air quality is satisfactory and poses little or no health risk.";
    if (aqi <= 100) return "Air quality is acceptable. Unusually sensitive individuals may consider limiting prolonged exertion.";
    if (aqi <= 150) return "Members of sensitive groups may experience health effects. General public is less likely to be affected.";
    if (aqi <= 200) return "Everyone may begin to experience health effects. Reduce prolonged outdoor exertion.";
    return "Health alert: everyone may experience more serious health effects. Avoid outdoor activity.";
  };

  const series = {
    humidity: hours.map((h) => h.humidity ?? NaN),
    visibility: hours.map((h) => h.visibility == null ? NaN : h.visibility / 1609.344),
    cloudCover: hours.map((h) => h.cloudCover ?? NaN),
    pressure: hours.map((h) => h.pressure == null ? NaN : h.pressure * 0.02953),
    uv: hours.map((h) => h.uvIndex ?? NaN),
    feelsLike: hours.map((h) => tempMode === "feelsLike" ? h.apparentTemperature : h.temperature),
    wind: hours.map((h) => h.windSpeed),
    gusts: hours.map((h) => h.windGusts ?? NaN),
    precipitation: hours.map((h) => h.precipProbability),
  };
  const units = {
    humidity: "%", visibility: " mi", cloudCover: "%", pressure: " hPa", uv: "",
    feelsLike: "°", wind: " mph", gusts: " mph", precipitation: "%",
  };
  const chartMetric = metric === "averages" || metric === "moon" || metric === "sunrise" || metric === "airQuality" ? null : metric;
  const range = chartMetric ? series[chartMetric] : [];
  const complete = fullDayHours(weather, day);
  const humidity = stats(complete.map((h) => h.humidity));
  const dew = stats(complete.map((h) => h.dewPoint));
  const pressure = stats(complete.map((h) => h.pressure));
  const previousPressure = weather.hourly.find((h) => {
    const elapsed = currentTime - Date.parse(h.time);
    return elapsed >= 3 * 3600000 && elapsed < 4 * 3600000;
  })?.pressure;
  const change = previousPressure == null ? null : current.pressure - previousPressure;
  const trend = change === null ? pressureLabel(current.pressure) :
    Math.abs(change) < 0.5 ? "Steady" : change > 0 ? "Rising" : "Falling";
  const inHg = (hPa: number) => (hPa * 0.02953).toFixed(2) + " inHg";
  const comparisonMetric = metric === "gusts" ? "wind" : metric;
  const comparison = (comparisonMetric === "wind" || comparisonMetric === "uv" ||
    comparisonMetric === "humidity" || comparisonMetric === "visibility" || comparisonMetric === "feelsLike")
    ? <DailyComparison weather={weather} metric={comparisonMetric} dayIndex={dayIndex} /> : null;
  const summary = chartMetric && complete.length > 0 && range.every(Number.isFinite) ? (
    <section className="daily-summary">
      <h3>{metric === "feelsLike" ? "Forecast" : "Daily Summary"}</h3>
      <p>
        {metric === "humidity" && humidity ? (
          <>Average humidity is {Math.round(humidity.mean)}%.
            {dew && ` The dew point ranges from ${degrees(dew.low)} to ${degrees(dew.high)}.`}</>
        ) : metric === "pressure" && pressure ? (
          <>Average pressure is {inHg(pressure.mean)}, with a low of {inHg(pressure.low)} and a high of {inHg(pressure.high)}.</>
        ) : metric === "feelsLike" && day ? (
          <>Temperatures range from {degrees(day.tempMin)} to {degrees(day.tempMax)}.
            {" "}It feels like {degrees(Math.min(...hours.map((h) => h.apparentTemperature)))} to {degrees(Math.max(...hours.map((h) => h.apparentTemperature)))}.</>
        ) : metric === "precipitation" ? (
          <>The peak chance of precipitation is {day?.precipProbabilityMax}%.
            {day?.precipitationTotal != null && ` The daily total is ${rainText(day.precipitationTotal)}.`}</>
        ) : metric === "visibility" ? (
          <>Visibility ranges from {Math.round(Math.min(...range))} to {Math.round(Math.max(...range))} mi.</>
        ) : metric === "wind" || metric === "gusts" ? (
          <>Wind speeds range from {Math.round(Math.min(...series.wind))} to {Math.round(Math.max(...series.wind))} mph
            {day?.windGustsMax != null && `, with gusts up to ${Math.round(day.windGustsMax)} mph`}.</>
        ) : (
          <>{meta.title} · Low {Math.round(Math.min(...range))}{units[chartMetric]} · High {Math.round(Math.max(...range))}{units[chartMetric]}</>
        )}
      </p>
    </section>
  ) : null;

  const totals = rollingPrecipitation(weather);
  const precipitationDetails = (
    <>
      <div className="ios-modal-card">
        <div className="ios-modal-card-title">Chance of Precipitation · {day?.precipProbabilityMax ?? 0}% peak</div>
        <BarChart currentIndex={currentIndex} title="Chance of precipitation" kind="chance" values={series.precipitation} labels={hourLabels} color="#60a5fa" unit="%" />
      </div>
      <section className="daily-summary">
        <h3>Precipitation Totals</h3>
        <div className="ios-modal-card">
          {dayIndex === 0 ? (
            <>
              <div className="ios-table-row"><span>Last 24 hours</span><span>{rainText(totals.past)}</span></div>
              <div className="ios-table-row"><span>Next 24 hours</span><span>{rainText(totals.next)}</span></div>
            </>
          ) : (
            <div className="ios-table-row"><span>Selected day</span><span>{rainText(day?.precipitationTotal)}</span></div>
          )}
        </div>
      </section>
    </>
  );
  const rainOptions = (
    <section className="daily-summary">
      <h3>Options</h3>
      <label className="ios-table-row ios-modal-card rain-unit">
        Precipitation
        <select value={rainUnit} onChange={(e) => updateSettings({rainUnit: e.target.value === "mm" ? "mm" : "in"})}>
          <option value="in">in</option><option value="mm">mm</option>
        </select>
      </label>
    </section>
  );

  const currentMs = new Date(current.time).getTime();
  const solar = metric === "sunrise"
    ? getTimes(new Date(currentMs), city.latitude, city.longitude, 0,
        Math.round((localClock(weather.timezone)(new Date(currentMs)) - currentMs) / 60000))
    : null;
  const showTime = (event?: Date | null) => event ? clockTime(event.toISOString(), weather.timezone) : "—";

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div
        className="ios-modal fade-in"
        role="dialog"
        aria-modal="true"
        aria-label={meta.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ios-modal-header">
          <button
            type="button"
            className="ios-modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
          <div className="ios-modal-title">
            <Icon name={meta.icon} size={16} />
            <span>{meta.title}</span>
          </div>
          <div className="ios-modal-spacer" />
        </div>

        <div className="ios-modal-scroll metric-scroll">
          {metric === "averages" && <Averages city={city} weather={weather} />}
          {chartMetric && day && (
            <div className="forecast-dates">
              <div role="group" aria-label="Forecast date">
                {days.map((d, i) => (
                  <button key={d.date} type="button" aria-pressed={day === d}
                    aria-label={dateLabel(d.date, { dateStyle: "full" })}
                    onClick={() => setDayIndex(i)}>
                    {dateLabel(d.date, { weekday: "narrow" })}
                    <span>{dateLabel(d.date, { day: "numeric" })}</span>
                  </button>
                ))}
              </div>
              {dateLabel(day.date, { dateStyle: "full" })}
            </div>
          )}
          {chartMetric && !summary && <p className="ios-modal-sub">A full day of readings is unavailable.</p>}
          {chartMetric && metric !== "uv" && metric !== "precipitation" && <div className="reading-label">Now</div>}
          {metric === "feelsLike" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{degrees(tempMode === "feelsLike" ? current.feelsLike : current.temperature)}</div>
                <div className="ios-modal-sub">
                  {tempMode === "feelsLike"
                    ? `Actual: ${degrees(current.temperature)}`
                    : `Feels Like: ${degrees(current.feelsLike)}`}
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-mode-toggle">
                  <button
                    type="button"
                    className={tempMode === "actual" ? "active" : ""}
                    onClick={() => setTempMode("actual")}
                  >
                    Actual
                  </button>
                  <button
                    type="button"
                    className={tempMode === "feelsLike" ? "active" : ""}
                    onClick={() => setTempMode("feelsLike")}
                  >
                    Feels Like
                  </button>
                </div>
                <SeriesChart
                  currentIndex={currentIndex}
                  kind="conditions" hours={hours} secondaryName={tempMode === "actual" ? "Feels like" : "Actual"} title={tempMode === "actual" ? "Temperature" : "Feels like"} values={series.feelsLike}
                  secondary={hours.map((h) => (tempMode === "feelsLike" ? h.temperature : h.apparentTemperature))}
                  labels={hourLabels}
                  color="#6fc8ff"
                  secondaryColor="rgba(255,255,255,0.4)"
                  unit="°"
                />
              </div>
              {precipitationDetails}
              {summary}
              {comparison}
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">About Feels Like</div>
                <p className="ios-modal-text">
                  Feels Like conveys how warm or cold the air feels on skin, accounting for wind chill, humidity, and solar radiation.
                </p>
              </div>
              {rainOptions}
            </>
          )}

          {(metric === "wind" || metric === "gusts") && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">
                  {Math.round(metric === "gusts" ? current.windGusts ?? current.windSpeed : current.windSpeed)} {windUnit()}
                  <span className="ios-modal-dir"> {windDirToCompass(current.windDirection)}</span>
                </div>
                <div className="ios-modal-sub">
                  Gusts: {typeof current.windGusts === "number" ? `${Math.round(current.windGusts)} ${windUnit()}` : "—"}
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">Wind Speed{typeof day?.windGustsMax === "number" ? ` · Peak gust ${Math.round(day.windGustsMax)} ${windUnit()}` : ""}</div>
                <SeriesChart
                  currentIndex={currentIndex}
                  kind="wind" hours={hours} secondaryName="Gusts" title="Wind speed" values={series.wind}
                  secondary={hours.map((h) => h.windGusts ?? h.windSpeed)}
                  labels={hourLabels}
                  color="#38bdf8"
                  secondaryColor="#a7f3d0"
                  unit=" mph"
                  minOverride={0}
                />
                <div className="ios-legend">
                  <span><i style={{ background: "#38bdf8" }} /> Wind speed ({windUnit()})</span>
                  <span><i style={{ background: "#a7f3d0" }} /> Gusts ({windUnit()})</span>
                </div>
              </div>
              {summary}
              {dayIndex === 0 && <ReadingMap city={city} layer="wind" label="Current wind"
                reading={`${Math.round(current.windSpeed)} mph ${windDirToCompass(current.windDirection)}`} />}
              {comparison}
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">About Wind Speed and Gusts</div>
                <p className="ios-modal-text">Wind speed describes sustained movement of the air. Gusts are brief increases in speed that can be much stronger than the sustained wind.</p>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">Beaufort Scale</div>
                <div className="ios-table">
                  {BEAUFORT_SCALE.map((row) => (
                    <div className="ios-table-row" key={row.bft}>
                      <span className="ios-bft-dot" style={{ background: row.color }} />
                      <span className="ios-bft-num">{row.bft}</span>
                      <span className="ios-bft-desc">{row.label}</span>
                      <span className="ios-bft-range">{row.range}</span>
                    </div>
                  ))}
                </div>
              </div>
              <section className="daily-summary">
                <h3>About the Beaufort Scale</h3>
                <p>The scale groups wind speeds by their effects on land and at sea, from calm at 0 to hurricane force at 12.</p>
              </section>
            </>
          )}

          {metric === "airQuality" && (
            <>
              {airQuality && <ReadingMap city={city} layer="airQuality" label="Air quality" reading={`${airQuality.usAqi} AQI`} />}
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{airQuality ? airQuality.usAqi : "—"}</div>
                <div className="ios-modal-sub">
                  {airQuality ? `${airQuality.label} · Scale: US AQI` : airQuality === undefined ? "Loading…" : "Air quality data unavailable"}
                </div>
              </div>
              {airQuality && (
                <>
                  <div className="ios-modal-card">
                    <div className="sev-bar ios-modal-sev">
                      <span
                        className="sev-knob"
                        style={{ left: `${Math.min(100, Math.max(0, (airQuality.usAqi / 300) * 100))}%` }}
                      />
                    </div>
                    {airQuality.yesterdayAqi != null && (
                      <p className="ios-modal-text">The AQI is {airQuality.usAqi} now, compared with {airQuality.yesterdayAqi} at this time yesterday.</p>
                    )}
                  </div>
                  <div className="ios-modal-card">
                    <div className="ios-modal-card-title">Health Information</div>
                    <p className="ios-modal-text">{aqiGuidance(airQuality.usAqi)}</p>
                  </div>
                  <div className="ios-modal-card">
                    <div className="ios-modal-card-title">Primary Pollutant</div>
                    <p className="ios-modal-text">{airQuality.dominantPollutant}
                      {airQuality.dominantPollutant !== "Unavailable" && " has the highest individual US AQI score at this location."}
                    </p>
                  </div>
                  <div className="ios-modal-card">
                    <div className="ios-modal-card-title">Pollutant Details</div>
                    <div className="ios-table">
                      <div className="ios-table-row">
                        <span className="ios-table-label">PM2.5</span>
                        <span className="ios-table-val">{airQuality.pm25 !== undefined ? `${airQuality.pm25.toFixed(1)} µg/m³` : "—"}</span>
                      </div>
                      <div className="ios-table-row">
                        <span className="ios-table-label">PM10</span>
                        <span className="ios-table-val">{airQuality.pm10 !== undefined ? `${airQuality.pm10.toFixed(1)} µg/m³` : "—"}</span>
                      </div>
                      <div className="ios-table-row">
                        <span className="ios-table-label">Ozone (O₃)</span>
                        <span className="ios-table-val">{airQuality.ozone !== undefined ? `${Math.round(airQuality.ozone)} µg/m³` : "—"}</span>
                      </div>
                      <div className="ios-table-row">
                        <span className="ios-table-label">Nitrogen Dioxide (NO₂)</span>
                        <span className="ios-table-val">{airQuality.no2 !== undefined ? `${airQuality.no2.toFixed(1)} µg/m³` : "—"}</span>
                      </div>
                      <div className="ios-table-row">
                        <span className="ios-table-label">Sulfur Dioxide (SO₂)</span>
                        <span className="ios-table-val">{airQuality.so2 !== undefined ? `${airQuality.so2.toFixed(1)} µg/m³` : "—"}</span>
                      </div>
                      <div className="ios-table-row">
                        <span className="ios-table-label">Carbon Monoxide (CO)</span>
                        <span className="ios-table-val">{airQuality.co !== undefined ? `${Math.round(airQuality.co)} µg/m³` : "—"}</span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {metric === "moon" && (
            <>
              <div className="ios-modal-hero ios-modal-hero--center">
                <MoonDisc fraction={moon.fraction} />
                <div className="ios-modal-value">{moon.name}</div>
                <div className="ios-modal-sub">{moonLabel} · {moon.illumination}% illuminated</div>
                <div className="moon-timeline">
                  <input type="range" aria-label="Moon timeline" min="-72" max="72" value={moonOffset}
                    aria-valuetext={moonLabel} onChange={(e)=>setMoonOffset(Number(e.target.value))}/>
                  <div>{[-72,-48,-24,0,24,48,72].map((offset) => (
                    <button key={offset} onClick={()=>setMoonOffset(offset)}>
                      {offset === 0 ? "Now" : dateLabel(new Date(currentTime+offset*3600000).toISOString(),{weekday:"short"})}
                    </button>
                  ))}</div>
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-table">
                  <div className="ios-table-row">
                    <span className="ios-table-label">Illumination</span>
                    <span className="ios-table-val">{moon.illumination}%</span>
                  </div>
                  <MoonFacts city={city} time={moonTime.toISOString()} timezone={weather.timezone} />
                  {nextPhases.map((event)=>(
                    <div className="ios-table-row" key={event.time}>
                      <span className="ios-table-label">Next {event.name}</span>
                      <span className="ios-table-val">{phaseDate(event.time)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">Calendar</div>
                <div className="moon-nav">
                  <button aria-label="Previous month" onClick={() => setMonthOffset((m) => m - 1)}>‹</button>
                  {calendarDays.monthName}
                  <button aria-label="Next month" onClick={() => setMonthOffset((m) => m + 1)}>›</button>
                </div>
                <div className="ios-moon-weekdays">
                  {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                    <span key={i}>{d}</span>
                  ))}
                </div>
                <div className="ios-moon-grid">
                  {calendarDays.cells.map((cell, i) =>
                    cell ? (
                      <div
                        key={i}
                        className={`ios-moon-cell ${cell.isToday ? "today" : ""}`}
                      >
                        <span className="ios-moon-day">{cell.day}</span>
                        <MiniMoon fraction={cell.fraction} size={18} />
                      </div>
                    ) : (
                      <div key={i} className="ios-moon-cell empty" />
                    )
                  )}
                </div>
                {calendarDays.events.map((event)=>(
                  <div className="ios-table-row" key={event.time}>
                    <span>{event.name}</span><span>{phaseDate(event.time)}</span>
                  </div>
                ))}
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">About Illumination</div>
                <p className="ios-modal-text">
                  Illumination is the percentage of the moon’s Earth-facing surface lit by the sun, independent of cloud cover or whether the moon is currently above the horizon.
                </p>
              </div>
              <section className="daily-summary">
                <h3>About Moon Distance</h3>
                <p>The Moon follows an elliptical orbit, so its distance changes throughout the month. The value shown is the estimated distance between the centers of Earth and the Moon.</p>
              </section>
            </>
          )}

          {metric === "sunrise" && today && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{clockTime(today.sunrise, weather.timezone)}</div>
                <div className="ios-modal-sub">
                  Sunset {clockTime(today.sunset, weather.timezone)} · {formatDayLength(today.sunrise, today.sunset)}
                </div>
              </div>
              <SeriesChart title="Sun altitude" kind="sun" currentIndex={currentIndex}
                values={hours.map((h) => getPosition(new Date(h.time), city.latitude, city.longitude).altitude)}
                minOverride={-90} maxOverride={90} color="#f3f4ff" unit="°" labels={hourLabels} />
              <div className="ios-modal-card">
                <div className="ios-table">
                  <div className="ios-table-row">
                    <span className="ios-table-label">First Light</span>
                    <span className="ios-table-val">{showTime(solar?.dawn)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Sunrise Today</span>
                    <span className="ios-table-val">{clockTime(today.sunrise, weather.timezone)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Golden Hour</span>
                    <span className="ios-table-val">{showTime(solar?.goldenHour)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Sunset Today</span>
                    <span className="ios-table-val">{clockTime(today.sunset, weather.timezone)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Last Light</span>
                    <span className="ios-table-val">{showTime(solar?.dusk)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Total Daylight</span>
                    <span className="ios-table-val">{formatDayLength(today.sunrise, today.sunset)}</span>
                  </div>
                </div>
              </div>
              <SunriseAverages city={city} time={current.time} timezone={weather.timezone} />
            </>
          )}

          {metric === "uv" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">
                  {dayIndex === 0 && hours[currentIndex]?.uvIndex != null
                    ? `${Math.round(hours[currentIndex]!.uvIndex!)} ${uvLabel(hours[currentIndex]!.uvIndex!)}`
                    : Math.round(day?.uvIndexMax ?? 0)}
                </div>
                <div className="ios-modal-sub">Peak UV {Math.round(day?.uvIndexMax ?? 0)} · {uvLabel(day?.uvIndexMax ?? 0)}</div>
              </div>
              {hours.length > 1 && series.uv.every(Number.isFinite) && (
                <div className="ios-modal-card">
                  <div className="ios-modal-card-title">UV Index</div>
                  <SeriesChart currentIndex={currentIndex} kind="uv" title="UV index" values={series.uv} labels={hourLabels}
                    color="#b6d43a" unit="" minOverride={0} maxOverride={Math.max(12, day?.uvIndexMax ?? 0, ...series.uv)} />
                </div>
              )}
              {summary}
              {comparison}
              <div className="ios-modal-card">
                <div className="sev-bar ios-modal-sev">
                  <span
                    className="sev-knob"
                    style={{ left: `${Math.min(100, Math.max(0, ((day?.uvIndexMax ?? 0) / 11) * 100))}%` }}
                  />
                </div>
                <div className="ios-modal-card-title">Protection Guidance</div>
                <p className="ios-modal-text">{uvGuidance(day?.uvIndexMax ?? 0)}</p>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">10-Day Peak UV</div>
                <div className="ios-table">
                  {daily.slice(0, 10).map((d, i) => (
                    <div className="ios-table-row" key={d.date}>
                      <span className="ios-table-label">{weekdayLabel(d.date, i, weather.timezone)}</span>
                      <span className="ios-table-val">{Math.round(d.uvIndexMax)} · {uvLabel(d.uvIndexMax)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {metric === "precipitation" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{rainText(day?.precipitationTotal)}</div>
                <div className="ios-modal-sub">Total for the day · Now {rainText(current.precipitation)}</div>
              </div>
              {hours.length > 0 && hours.every((h) => Number.isFinite(h.precipitation)) && (
                <div className="ios-modal-card">
                  <div className="ios-modal-card-title">Hourly Precipitation ({rainUnit})</div>
                  <BarChart title="Hourly precipitation" kind="rain" currentIndex={currentIndex}
                    precision={rainUnit === "in" ? 2 : 1} values={hours.map((h) => rainValue(h.precipitation!))} labels={hourLabels}
                    maxOverride={Math.max(rainUnit === "in" ? 0.45 : 11.43, ...hours.map((h) => rainValue(h.precipitation!)))}
                    unit={" " + rainUnit} color="#5ac8fa" />
                </div>
              )}
              {precipitationDetails}
              {summary}
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">10-Day Chance</div>
                <div className="ios-table">
                  {daily.slice(0, 10).map((d, i) => (
                    <div className="ios-table-row" key={d.date}>
                      <span className="ios-table-label">{weekdayLabel(d.date, i, weather.timezone)}</span>
                      <span className="ios-table-val">{d.precipProbabilityMax}%</span>
                    </div>
                  ))}
                </div>
              </div>
              <section className="daily-summary">
                <h3>About Precipitation Intensity</h3>
                <p>Hourly amounts show how much precipitation accumulates in an hour. Chance describes how likely precipitation is, regardless of the amount.</p>
              </section>
              {rainOptions}
            </>
          )}

          {metric === "humidity" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{Math.round(current.humidity)}%</div>
                <div className="ios-modal-sub">
                  {typeof current.dewPoint === "number"
                    ? `Dew point ${degrees(current.dewPoint)} · ${humidityNote(current.humidity)}`
                    : humidityNote(current.humidity)}
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">Humidity</div>
                <SeriesChart
                  currentIndex={currentIndex}
                  kind="humidity" title="Humidity" values={series.humidity}
                  labels={hourLabels}
                  color="#38bdf8"
                  unit="%"
                  minOverride={0}
                  maxOverride={100}
                />
              </div>
              {summary}
              {comparison}
            </>
          )}

          {metric === "visibility" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">
                  {typeof current.visibility === "number" ? formatVisibility(current.visibility) : "—"}
                </div>
                <div className="ios-modal-sub">
                  {typeof current.visibility === "number" ? visibilityNote(current.visibility) : "Unavailable"}
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">Visibility (mi)</div>
                <SeriesChart
                  currentIndex={currentIndex}
                  kind="visibility" title="Visibility" values={series.visibility}
                  labels={hourLabels}
                  color="#ffffff"
                  unit=" mi"
                  minOverride={0}
                />
              </div>
              {summary}
              {comparison}
            </>
          )}

          {metric === "cloudCover" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">
                  {typeof current.cloudCover === "number" ? `${Math.round(current.cloudCover)}%` : "—"}
                </div>
                <div className="ios-modal-sub">
                  {typeof current.cloudCover === "number"
                    ? current.cloudCover >= 80
                      ? "Overcast"
                      : current.cloudCover >= 40
                      ? "Partly cloudy"
                      : "Mostly clear"
                    : "Unavailable"}
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">Cloud Cover</div>
                <SeriesChart
                  currentIndex={currentIndex}
                  title="Cloud cover" values={series.cloudCover}
                  labels={hourLabels}
                  color="#cbd5e1"
                  unit="%"
                  minOverride={0}
                  maxOverride={100}
                />
              </div>
              {summary}
              {comparison}
            </>
          )}

          {metric === "pressure" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{inHg(current.pressure)}</div>
                <div className="ios-modal-sub">
                  {Math.round(current.pressure)} hPa · {trend}
                </div>
              </div>
              {hours.length > 1 && series.pressure.every(Number.isFinite) && (
                <div className="ios-modal-card">
                  <div className="ios-modal-card-title">Pressure (inHg)</div>
                  <SeriesChart currentIndex={currentIndex} kind="pressure" title="Pressure" values={series.pressure} labels={hourLabels}
                    precision={2} minOverride={Math.min(...series.pressure) - 0.04}
                    maxOverride={Math.max(...series.pressure) + 0.04}
                    color="#c952ea" unit=" inHg"  />
                </div>
              )}
              {summary}
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">About Barometric Pressure</div>
                <p className="ios-modal-text">
                  Standard sea-level pressure is 1013 hPa (29.92 inHg). Rapidly falling pressure often signals approaching storms, while rising pressure generally accompanies clearer, calmer weather.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
