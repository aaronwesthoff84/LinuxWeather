import { useEffect, useMemo, useState } from "react";
import type { NormalizedWeather } from "../../data/types";
import type { AirQuality } from "../../services/airQualityService";
import {
  formatDayLength,
  goldenHourText,
  moonPhase,
} from "../../services/astronomyService";
import { upcomingHours } from "../../services/weatherService";
import {
  degrees,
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
  metric: DetailMetric;
  weather: NormalizedWeather;
  airQuality?: AirQuality | null;
  onClose: () => void;
}

const META: Record<DetailMetric, { title: string; icon: IconName }> = {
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

function SeriesChart({
  values,
  secondary,
  labels,
  color,
  secondaryColor,
  unit,
  minOverride,
  maxOverride,
}: {
  values: number[];
  secondary?: number[];
  labels: string[];
  color: string;
  secondaryColor?: string;
  unit: string;
  minOverride?: number;
  maxOverride?: number;
}) {
  if (values.length < 2) return null;
  const all = secondary ? [...values, ...secondary] : values;
  const minVal = minOverride ?? Math.floor(Math.min(...all));
  const maxVal = maxOverride ?? Math.ceil(Math.max(...all));
  const span = Math.max(1, maxVal - minVal);
  const w = 560;
  const h = 156;
  const padL = 12;
  const padR = 40;
  const padT = 14;
  const padB = 24;
  const iw = w - padL - padR;
  const ih = h - padT - padB;

  const toPt = (v: number, i: number) => {
    const x = padL + (i / (values.length - 1)) * iw;
    const y = padT + ih - ((v - minVal) / span) * ih;
    return [x, y] as const;
  };

  const mainPts = values.map((v, i) => toPt(v, i));
  const mainLine = mainPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaPath = `M ${padL},${padT + ih} L ${mainLine} L ${(padL + iw).toFixed(1)},${padT + ih} Z`;

  const secLine = secondary
    ? secondary
        .map((v, i) => {
          const [x, y] = toPt(v, i);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ")
    : null;

  const yTicks = [0, 0.5, 1];
  const xTickIdxs = [0, Math.floor(values.length / 3), Math.floor((values.length * 2) / 3), values.length - 1];

  return (
    <svg className="ios-modal-chart" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {yTicks.map((tk) => {
        const y = padT + ih - tk * ih;
        const val = Math.round(minVal + tk * span);
        return (
          <g key={tk}>
            <line x1={padL} y1={y} x2={padL + iw} y2={y} stroke="rgba(255,255,255,0.1)" strokeDasharray="3 4" />
            <text x={w - 4} y={y + 4} textAnchor="end" className="ios-chart-axis">
              {val}{unit}
            </text>
          </g>
        );
      })}
      <path d={areaPath} fill={color} opacity="0.16" />
      {secLine && (
        <polyline
          fill="none"
          stroke={secondaryColor ?? "rgba(255,255,255,0.5)"}
          strokeWidth="2"
          strokeDasharray="4 4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={secLine}
        />
      )}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={mainLine}
      />
      {mainPts[0] && (
        <circle cx={mainPts[0][0]} cy={mainPts[0][1]} r="4" fill="#fff" stroke={color} strokeWidth="2" />
      )}
      {xTickIdxs.map((idx) => {
        const pt = mainPts[idx];
        const lbl = labels[idx];
        if (!pt || !lbl) return null;
        return (
          <text key={idx} x={pt[0]} y={h - 6} textAnchor="middle" className="ios-chart-axis">
            {lbl}
          </text>
        );
      })}
    </svg>
  );
}

function BarChart({
  values,
  labels,
  color,
  unit,
  maxOverride = 100,
}: {
  values: number[];
  labels: string[];
  color: string;
  unit: string;
  maxOverride?: number;
}) {
  if (values.length === 0) return null;
  const w = 560;
  const h = 148;
  const padL = 10;
  const padR = 40;
  const padT = 14;
  const padB = 24;
  const iw = w - padL - padR;
  const ih = h - padT - padB;
  const barW = Math.max(4, iw / values.length - 4);
  const maxVal = Math.max(1, maxOverride);

  return (
    <svg className="ios-modal-chart" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {[0, 0.5, 1].map((tk) => {
        const y = padT + ih - tk * ih;
        return (
          <g key={tk}>
            <line x1={padL} y1={y} x2={padL + iw} y2={y} stroke="rgba(255,255,255,0.1)" strokeDasharray="3 4" />
            <text x={w - 4} y={y + 4} textAnchor="end" className="ios-chart-axis">
              {Math.round(tk * maxVal)}{unit}
            </text>
          </g>
        );
      })}
      {values.map((v, i) => {
        const bh = Math.max(2, (Math.min(maxVal, Math.max(0, v)) / maxVal) * ih);
        const x = padL + i * (iw / values.length) + 2;
        const y = padT + ih - bh;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={barW}
            height={bh}
            rx="3"
            fill={color}
            opacity={v > 0 ? 0.85 : 0.2}
          />
        );
      })}
      {[0, Math.floor(values.length / 3), Math.floor((values.length * 2) / 3), values.length - 1].map((idx) => {
        const lbl = labels[idx];
        if (!lbl) return null;
        const x = padL + idx * (iw / values.length) + barW / 2;
        return (
          <text key={idx} x={x} y={h - 6} textAnchor="middle" className="ios-chart-axis">
            {lbl}
          </text>
        );
      })}
    </svg>
  );
}

export function DetailModal({ metric, weather, airQuality, onClose }: Props) {
  const [tempMode, setTempMode] = useState<"actual" | "feelsLike">("feelsLike");
  const hours = useMemo(() => upcomingHours(weather, 24), [weather]);
  const hourLabels = useMemo(
    () => hours.map((h, i) => hourLabel(h.time, i, weather.timezone)),
    [hours, weather.timezone]
  );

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
  const moon = moonPhase(new Date(current.time));

  const calendarDays = useMemo(() => {
    const now = new Date(current.time);
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();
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
        isToday: d === now.getUTCDate(),
      });
    }
    return { monthName, cells };
  }, [current.time]);

  const daysToNextFull = Math.max(
    1,
    Math.round(((0.5 - moon.fraction + 1) % 1) * 29.53)
  );
  const daysToNextNew = Math.max(
    1,
    Math.round(((1 - moon.fraction) % 1) * 29.53)
  );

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

  const currentMs = new Date(current.time).getTime();
  const srMs = today ? new Date(today.sunrise).getTime() : currentMs;
  const ssMs = today ? new Date(today.sunset).getTime() : currentMs;
  const firstLight = today ? new Date(srMs - 29 * 60_000).toISOString() : "";
  const lastLight = today ? new Date(ssMs + 29 * 60_000).toISOString() : "";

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

        <div className="ios-modal-scroll">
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
                  values={hours.map((h) => (tempMode === "feelsLike" ? h.apparentTemperature : h.temperature))}
                  secondary={hours.map((h) => (tempMode === "feelsLike" ? h.temperature : h.apparentTemperature))}
                  labels={hourLabels}
                  color="#6fc8ff"
                  secondaryColor="rgba(255,255,255,0.4)"
                  unit="°"
                />
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">About Feels Like</div>
                <p className="ios-modal-text">
                  Feels Like conveys how warm or cold the air feels on skin, accounting for wind chill, humidity, and solar radiation.
                </p>
              </div>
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
                  {typeof today?.windGustsMax === "number" ? ` · Daily max ${Math.round(today.windGustsMax)} ${windUnit()}` : ""}
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">Next 24 Hours</div>
                <SeriesChart
                  values={hours.map((h) => h.windSpeed)}
                  secondary={hours.map((h) => h.windGusts ?? h.windSpeed)}
                  labels={hourLabels}
                  color="#38bdf8"
                  secondaryColor="#a7f3d0"
                  unit=""
                  minOverride={0}
                />
                <div className="ios-legend">
                  <span><i style={{ background: "#38bdf8" }} /> Wind speed ({windUnit()})</span>
                  <span><i style={{ background: "#a7f3d0" }} /> Gusts ({windUnit()})</span>
                </div>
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
            </>
          )}

          {metric === "airQuality" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{airQuality ? airQuality.usAqi : "—"}</div>
                <div className="ios-modal-sub">
                  {airQuality ? `${airQuality.label} · Scale: US AQI` : "Air quality data unavailable"}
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
                    <div className="ios-modal-card-title">Health Information</div>
                    <p className="ios-modal-text">{aqiGuidance(airQuality.usAqi)}</p>
                  </div>
                  <div className="ios-modal-card">
                    <div className="ios-modal-card-title">Primary Pollutant: {airQuality.dominantPollutant}</div>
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
                <MiniMoon fraction={moon.fraction} size={116} />
                <div className="ios-modal-value">{moon.name}</div>
                <div className="ios-modal-sub">{moon.illumination}% illuminated</div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-table">
                  <div className="ios-table-row">
                    <span className="ios-table-label">Illumination</span>
                    <span className="ios-table-val">{moon.illumination}%</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Next Full Moon</span>
                    <span className="ios-table-val">{daysToNextFull} days</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Next New Moon</span>
                    <span className="ios-table-val">{daysToNextNew} days</span>
                  </div>
                </div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">{calendarDays.monthName}</div>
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
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">About Illumination</div>
                <p className="ios-modal-text">
                  Illumination is the percentage of the moon’s Earth-facing surface lit by the sun, independent of cloud cover or whether the moon is currently above the horizon.
                </p>
              </div>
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
              <div className="ios-modal-card">
                <div className="ios-table">
                  <div className="ios-table-row">
                    <span className="ios-table-label">First Light</span>
                    <span className="ios-table-val">{clockTime(firstLight, weather.timezone)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Sunrise Today</span>
                    <span className="ios-table-val">{clockTime(today.sunrise, weather.timezone)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Golden Hour</span>
                    <span className="ios-table-val">{goldenHourText(today.sunset, weather.timezone).replace("Golden hr ", "")}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Sunset Today</span>
                    <span className="ios-table-val">{clockTime(today.sunset, weather.timezone)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Last Light</span>
                    <span className="ios-table-val">{clockTime(lastLight, weather.timezone)}</span>
                  </div>
                  <div className="ios-table-row">
                    <span className="ios-table-label">Total Daylight</span>
                    <span className="ios-table-val">{formatDayLength(today.sunrise, today.sunset)}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {metric === "uv" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{Math.round(today?.uvIndexMax ?? 0)}</div>
                <div className="ios-modal-sub">{uvLabel(today?.uvIndexMax ?? 0)} peak UV today</div>
              </div>
              <div className="ios-modal-card">
                <div className="sev-bar ios-modal-sev">
                  <span
                    className="sev-knob"
                    style={{ left: `${Math.min(100, Math.max(0, ((today?.uvIndexMax ?? 0) / 11) * 100))}%` }}
                  />
                </div>
                <div className="ios-modal-card-title">Protection Guidance</div>
                <p className="ios-modal-text">{uvGuidance(today?.uvIndexMax ?? 0)}</p>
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
                <div className="ios-modal-value">{current.precipitation.toFixed(1)} mm</div>
                <div className="ios-modal-sub">{today?.precipProbabilityMax ?? 0}% peak chance today</div>
              </div>
              <div className="ios-modal-card">
                <div className="ios-modal-card-title">Next 24 Hours Chance</div>
                <BarChart
                  values={hours.map((h) => h.precipProbability)}
                  labels={hourLabels}
                  color="#60a5fa"
                  unit="%"
                  maxOverride={100}
                />
              </div>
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
                <div className="ios-modal-card-title">Next 24 Hours Humidity</div>
                <SeriesChart
                  values={hours.map((h) => h.humidity)}
                  labels={hourLabels}
                  color="#38bdf8"
                  unit="%"
                  minOverride={0}
                  maxOverride={100}
                />
              </div>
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
                <div className="ios-modal-card-title">Next 24 Hours Visibility (km)</div>
                <SeriesChart
                  values={hours.map((h) => (h.visibility ?? 0) / 1000)}
                  labels={hourLabels}
                  color="#a5b4fc"
                  unit="km"
                  minOverride={0}
                />
              </div>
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
                <div className="ios-modal-card-title">Next 24 Hours Cloud Cover</div>
                <SeriesChart
                  values={hours.map((h) => h.cloudCover ?? 0)}
                  labels={hourLabels}
                  color="#cbd5e1"
                  unit="%"
                  minOverride={0}
                  maxOverride={100}
                />
              </div>
            </>
          )}

          {metric === "pressure" && (
            <>
              <div className="ios-modal-hero">
                <div className="ios-modal-value">{Math.round(current.pressure)} hPa</div>
                <div className="ios-modal-sub">
                  {(current.pressure * 0.02953).toFixed(2)} inHg · {pressureLabel(current.pressure)}
                </div>
              </div>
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
