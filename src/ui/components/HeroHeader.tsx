import { useEffect, useState } from "react";
import { displayCityName, type City, type NormalizedWeather } from "../../data/types";
import { glyphFor, labelFor } from "../../data/weatherCodes";
import { degrees } from "../../services/unitService";
import { clockTime } from "../../utils/format";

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
      return `Offline · Last updated ${hours > 0 ? `${hours} hours` : `${diffMin} min`} ago`;
    }

    if (diffMin <= 1) return "Updated just now";
    if (diffMin < 60) return `Updated ${diffMin} min ago`;
    const hours = Math.round(diffMin / 60);
    return `Updated ${hours} hours ago`;
  };

  const updatedText = getUpdatedText();

  return (
    <header className="hero fade-in">
      <div className="city">{displayCityName(city)}</div>
      <div className="temp">{degrees(current.temperature)}</div>
      <div className="summary hero-summary-row">
        <span className="hero-glyph" aria-hidden="true">
          {glyphFor(current.weatherCode, current.isDay)}
        </span>
        <span>{labelFor(current.weatherCode)}</span>
      </div>
      <div className="hilo">
        H:{degrees(todayHigh)} &nbsp; L:{degrees(todayLow)}
      </div>
      {today && (
        <div className="hero-sun">
          <span>🌅 {clockTime(today.sunrise, timezone)}</span>
          <span>🌇 {clockTime(today.sunset, timezone)}</span>
        </div>
      )}
      {updatedText && (
        <button
          type="button"
          className={`hero-updated hero-updated-btn ${stale ? "hero-updated--stale" : ""}`}
          onClick={onRefresh}
          title="Tap to refresh"
        >
          {stale ? `Stale data · ${updatedText}` : updatedText}
        </button>
      )}
    </header>
  );
}
