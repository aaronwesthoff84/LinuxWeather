import type { NormalizedWeather } from "../../data/types";
import type { AirQuality } from "../../services/airQualityService";
import {
  formatDayLength,
  goldenHourText,
  moonPhase,
} from "../../services/astronomyService";
import { DetailCard } from "./DetailCard";
import {
  degrees,
  formatVisibility,
  visibilityNote,
  windUnit,
} from "../../services/unitService";
import {
  clockTime,
  humidityNote,
  pressureLabel,
  uvLabel,
  windDirToCompass,
} from "../../utils/format";

interface Props {
  weather: NormalizedWeather;
  airQuality?: AirQuality | null;
  surface: string;
}

export function DetailGrid({ weather, airQuality, surface }: Props) {
  const { current, daily } = weather;
  const today = daily[0];
  const uv = today?.uvIndexMax ?? 0;
  const moon = moonPhase(new Date(current.time));
  const hasVisibility = typeof current.visibility === "number" && Number.isFinite(current.visibility);
  const gusts = current.windGusts;
  const cloudCover = current.cloudCover;
  const feelsSub =
    typeof current.dewPoint === "number"
      ? `Dew point ${degrees(current.dewPoint)}`
      : current.feelsLike < current.temperature
      ? "Feels cooler than actual"
      : "Feels warmer than actual";

  return (
    <section className="detail-grid fade-in">
      <DetailCard
        surface={surface}
        icon="☀️"
        caption="UV Index"
        value={Math.round(uv)}
        sub={uvLabel(uv)}
        severity={uv / 11}
      />
      <DetailCard
        surface={surface}
        icon="🌅"
        caption="Sunrise"
        value={today ? clockTime(today.sunrise, weather.timezone) : "—"}
        sub={
          today
            ? `Sunset ${clockTime(today.sunset, weather.timezone)} · ${formatDayLength(
                today.sunrise,
                today.sunset
              )} · ${goldenHourText(today.sunset, weather.timezone)}`
            : undefined
        }
      />
      <DetailCard
        surface={surface}
        icon={moon.emoji}
        caption="Moon Phase"
        value={`${moon.illumination}%`}
        sub={moon.name}
      />
      <DetailCard
        surface={surface}
        icon="💨"
        caption="Wind"
        value={`${Math.round(current.windSpeed)}`}
        sub={`${windUnit()} · ${windDirToCompass(current.windDirection)}`}
      />
      <DetailCard
        surface={surface}
        icon="🌬️"
        caption="Wind Gusts"
        value={typeof gusts === "number" ? `${Math.round(gusts)}` : "—"}
        sub={
          typeof today?.windGustsMax === "number"
            ? `${windUnit()} · Max ${Math.round(today.windGustsMax)}`
            : windUnit()
        }
      />
      <DetailCard
        surface={surface}
        icon="🌧️"
        caption="Precipitation"
        value={`${current.precipitation.toFixed(1)} mm`}
        sub={`${today?.precipProbabilityMax ?? 0}% chance today`}
      />
      <DetailCard
        surface={surface}
        icon="🌡️"
        caption="Feels Like"
        value={degrees(current.feelsLike)}
        sub={feelsSub}
      />
      <DetailCard
        surface={surface}
        icon="💧"
        caption="Humidity"
        value={`${Math.round(current.humidity)}%`}
        sub={humidityNote(current.humidity)}
      />
      <DetailCard
        surface={surface}
        icon="👁️"
        caption="Visibility"
        value={hasVisibility ? formatVisibility(current.visibility!) : "—"}
        sub={hasVisibility ? visibilityNote(current.visibility!) : "Unavailable"}
      />
      <DetailCard
        surface={surface}
        icon="☁️"
        caption="Cloud Cover"
        value={typeof cloudCover === "number" ? `${Math.round(cloudCover)}%` : "—"}
        sub={
          typeof cloudCover === "number"
            ? cloudCover >= 80
              ? "Overcast"
              : cloudCover >= 40
              ? "Partly cloudy"
              : "Mostly clear"
            : "Unavailable"
        }
      />
      <DetailCard
        surface={surface}
        icon="📊"
        caption="Pressure"
        value={`${Math.round(current.pressure)}`}
        sub={`hPa · ${pressureLabel(current.pressure)}`}
        severity={(current.pressure - 980) / (1050 - 980)}
      />
      <DetailCard
        surface={surface}
        icon="🍃"
        caption="Air Quality"
        value={airQuality ? `${airQuality.usAqi}` : "—"}
        sub={
          airQuality
            ? `${airQuality.label} · US AQI · ${airQuality.dominantPollutant}`
            : "Loading…"
        }
        severity={airQuality ? Math.min(1, airQuality.usAqi / 300) : undefined}
      />
    </section>
  );
}
