import { useEffect, useState } from "react";
import { displayCityName, type City, type NormalizedWeather } from "../../data/types";
import { labelFor } from "../../data/weatherCodes";
import { degrees } from "../../services/unitService";
import { clockTime } from "../../utils/format";
import { t } from "../strings";
import { MoonDisc } from "./SkyVisuals";
import { moonPhase } from "../../services/astronomyService";
import { WeatherIcon } from "./WeatherIcon";

interface Props {
  city: City;
  weather: NormalizedWeather;
  lastUpdated?: number;
  stale?: boolean;
  onRefresh?: () => void;
}

export function HeroHeader({ city, weather, lastUpdated, stale, onRefresh }: Props) {
  const { current, todayHigh, todayLow, daily, timezone } = weather;
  const today = daily[0];
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const getUpdatedText = () => {
    if (!lastUpdated) return "";
    const diffMs = Math.max(0, now - lastUpdated);
    const diffMin = Math.round(diffMs / 60000);
    const isOffline = typeof navigator !== "undefined" && !navigator.onLine;

    if (isOffline) {
      const hours = Math.round(diffMin / 60);
      return hours > 0
        ? t("offlineHoursAgo", { hours })
        : t("offlineMinutesAgo", { minutes: diffMin });
    }

    if (diffMin <= 1) return t("updatedJustNow");
    if (diffMin < 60) return t("updatedMinutesAgo", { minutes: diffMin });
    const hours = Math.round(diffMin / 60);
    return t("updatedHoursAgo", { hours });
  };

  const updatedText = getUpdatedText();

  return (
    <header className="hero fade-in">
      {!current.isDay && current.weatherCode <= 1 && (
        <MoonDisc fraction={moonPhase(new Date(current.time)).fraction} />
      )}
      {city.isCurrent && <div className="hero-kicker">My Location</div>}
      <div className="city">{displayCityName(city)}</div>
      <div className="temp">{degrees(current.temperature)}</div>
      <div className="hero-meta">Feels Like: {degrees(current.feelsLike)}</div>
      <div className="hilo">
        H:{degrees(todayHigh)} &nbsp; L:{degrees(todayLow)}
      </div>
      <div className="hero-context">
        <div className="summary hero-summary-row">
          <WeatherIcon code={current.weatherCode} isDay={current.isDay} size={24} className="hero-glyph" />
          <span>{labelFor(current.weatherCode)}</span>
        </div>
        {today && (
          <div className="hero-sun">
            <span>Sunrise {clockTime(today.sunrise, timezone)}</span>
            <span>Sunset {clockTime(today.sunset, timezone)}</span>
          </div>
        )}
        {updatedText && (
          <button
            type="button"
            className={`hero-updated hero-updated-btn ${stale ? "hero-updated--stale" : ""}`}
            onClick={onRefresh}
            title={t("tapToRefresh")}
          >
            {stale ? t("stalePrefix", { text: updatedText }) : updatedText}
          </button>
        )}
      </div>
    </header>
  );
}
