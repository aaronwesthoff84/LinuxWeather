import type { NormalizedWeather } from "../../data/types";
import { comparisonValues, fullDayHours } from "../../services/dailyStats";

const config = {
  humidity: ["Average humidity", "%"],
  visibility: ["Maximum visibility", " mi"],
  wind: ["Peak wind gust", " mph"],
  uv: ["Peak UV index", ""],
  feelsLike: ["High temperature", "°"],
} as const;

interface Props {
  weather: NormalizedWeather;
  dayIndex: number;
  metric: keyof typeof config;
}

export function DailyComparison({ weather, dayIndex, metric }: Props) {
  const selected = weather.daily[dayIndex];
  const previous = dayIndex ? weather.daily[dayIndex - 1] : weather.yesterday;
  if (!selected) return null;
  const [title, unit] = config[metric];
  const label = (date: string) => new Date(date).toLocaleDateString(undefined, {
    timeZone: weather.timezone, month: "short", day: "numeric",
  });
  const a = comparisonValues(selected, fullDayHours(weather, selected))[metric];
  const b = previous ? comparisonValues(previous, fullDayHours(weather, previous))[metric] : null;
  const heading = <h3>Daily Comparison</h3>;
  if (!previous || a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b)) {
    return (
      <section className="daily-summary">
        {heading}
        <p>Two complete days of {title.toLowerCase()} data are needed for comparison.</p>
      </section>
    );
  }
  const names = dayIndex ? [label(selected.date), label(previous.date)] : ["Today", "Yesterday"];
  const relation = a === b ? "the same as" : a > b ? "higher than" : "lower than";
  const max = Math.max(a, b, 1);
  const floor = Math.min(selected.tempMin, previous.tempMin);
  const span = Math.max(1, selected.tempMax - floor, previous.tempMax - floor);
  return (
    <section className="daily-summary">
      {heading}
      <div className="ios-modal-card comparison">
        <div>{title} is {relation} {dayIndex ? "the previous day" : "yesterday"}.</div>
        {[selected, previous].map((day, i) => {
          const value = i === 0 ? a : b;
          return (
            <div className="comparison-row" key={day.date}>
              <span>{names[i]}</span>
              {metric === "feelsLike" && <span>{Math.round(day.tempMin)}°</span>}
              <div className="comparison-track">
                <div style={metric === "feelsLike" ? {
                  marginLeft: `${100 * (day.tempMin - floor) / span}%`,
                  width: `${100 * (day.tempMax - day.tempMin) / span}%`,
                  background: "linear-gradient(90deg,#3baaff,#51dacc)",
                } : { width: `${100 * value / max}%` }} />
              </div>
              <strong>{value}{unit}</strong>
            </div>
          );
        })}
      </div>
    </section>
  );
}
