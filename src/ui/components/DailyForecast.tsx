import type { NormalizedWeather } from "../../data/types";
import { degrees } from "../../services/unitService";
import { weekdayLabel } from "../../utils/format";
import { Icon } from "./Icon";
import type { HourlyMode } from "./HourlyStrip";
import { WeatherIcon } from "./WeatherIcon";

interface Props {
  weather: NormalizedWeather;
  surface: string;
  mode: HourlyMode;
}

export function DailyForecast({ weather, surface, mode }: Props) {
  const days = weather.daily.slice(0, 10);
  if (days.length === 0) {
    return (
      <section className="card daily fade-in" style={{ backgroundColor: surface }}>
        <div className="card-caption">
          <Icon name="calendar" size={13} /> 10-Day Forecast
        </div>
        <div className="status inline-status">Forecast unavailable.</div>
      </section>
    );
  }
  const windScale = Math.max(
    10,
    Math.ceil(Math.max(...days.map((d) => Math.max(d.windMax, d.windGustsMax ?? 0))) / 10) * 10
  );
  const globalMin = Math.min(...days.map((d) => d.tempMin));
  const globalMax = Math.max(...days.map((d) => d.tempMax));
  const span = Math.max(1, globalMax - globalMin);
  const hue = (degreesF: number) => Math.max(5, Math.min(225, 262 - degreesF * 2.35));
  const position = Math.min(
    100,
    Math.max(0, ((weather.current.temperature - globalMin) / span) * 100)
  );

  return (
    <section className="card daily fade-in" style={{ backgroundColor: surface }}>
      <h2 className="sr-only">10-Day Forecast</h2>
      {mode === "wind" && (
        <header className="daily-key wind-key">
          <span>Daily peaks · mph</span>
          <b>Wind</b>
          <b>Gust</b>
        </header>
      )}
      {mode === "precip" && (
        <header className="daily-key">
          <span>Peak precipitation chance</span>
          <span>0–100%</span>
        </header>
      )}
      {days.map((d, i) => {
        const left = ((d.tempMin - globalMin) / span) * 100;
        const width = ((d.tempMax - d.tempMin) / span) * 100;
        return (
          <div className="day-row" key={d.date} data-mode={mode}>
            <span className="d-name">{weekdayLabel(d.date, i, weather.timezone)}</span>
            {mode !== "wind" && (
              <span className="d-glyph">
                <WeatherIcon
                  code={d.weatherCode}
                  isDay={i === 0 ? weather.current.isDay : true}
                  size={24}
                />
              </span>
            )}
            {mode === "conditions" ? (
              <>
                <span className="d-low">{degrees(d.tempMin)}</span>
                <div className="range-track">
                  <div
                    className="range-fill"
                    style={{
                      left: `${Math.min(left, 97)}%`,
                      width: `${Math.max(width, 3)}%`,
                      background: `linear-gradient(90deg,hsl(${hue(d.tempMin)} 94% 65%),hsl(${hue(d.tempMax)} 82% 65%))`,
                    }}
                  />
                  {i === 0 && <span className="sev-knob" style={{ left: `${position}%` }} />}
                </div>
                <span className="d-high">{degrees(d.tempMax)}</span>
              </>
            ) : mode === "precip" ? (
              <>
                <div className="range-track chance-track" aria-hidden="true">
                  <div className="range-fill" style={{ width: d.precipProbabilityMax + "%" }} />
                </div>
                <span className="d-high">{Math.round(d.precipProbabilityMax)}%</span>
              </>
            ) : (
              <>
                <div className="range-track wind-track" aria-hidden="true">
                  {d.windGustsMax != null && (
                    <div
                      className="range-fill gust-fill"
                      style={{ width: (100 * d.windGustsMax) / windScale + "%" }}
                    />
                  )}
                  <div
                    className="range-fill"
                    style={{ width: (100 * d.windMax) / windScale + "%" }}
                  />
                </div>
                <span
                  className="wind-value"
                  aria-label={"Peak wind " + Math.round(d.windMax) + " mph"}
                >
                  {Math.round(d.windMax)}
                </span>
                <span
                  className="gust-value"
                  aria-label={
                    d.windGustsMax == null
                      ? "Gust unavailable"
                      : "Peak gust " + Math.round(d.windGustsMax) + " mph"
                  }
                >
                  {d.windGustsMax == null ? "—" : Math.round(d.windGustsMax)}
                </span>
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
