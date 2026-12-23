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
import { t } from "../strings";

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
        caption={t("detailUvIndex")}
        value={Math.round(uv)}
        sub={uvLabel(uv)}
        severity={uv / 11}
      />
      <DetailCard
        surface={surface}
        icon="🌅"
        caption={t("detailSunrise")}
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
        caption={t("detailMoonPhase")}
        value={`${moon.illumination}%`}
        sub={moon.name}
      />
      <DetailCard
        surface={surface}
        icon="💨"
        caption={t("detailWind")}
        value={`${Math.round(current.windSpeed)}`}
        sub={`${windUnit()} · ${windDirToCompass(current.windDirection)}`}
      />
      <DetailCard
        surface={surface}
        icon="🌬️"
        caption={t("detailWindGusts")}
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
        caption={t("detailPrecipitation")}
        value={`${current.precipitation.toFixed(1)} mm`}
        sub={`${today?.precipProbabilityMax ?? 0}% chance today`}
      />
      <DetailCard
        surface={surface}
        icon="🌡️"
        caption={t("detailFeelsLike")}
        value={degrees(current.feelsLike)}
        sub={feelsSub}
      />
      <DetailCard
        surface={surface}
        icon="💧"
        caption={t("detailHumidity")}
        value={`${Math.round(current.humidity)}%`}
        sub={humidityNote(current.humidity)}
      />
      <DetailCard
        surface={surface}
        icon="👁️"
        caption={t("detailVisibility")}
        value={hasVisibility ? formatVisibility(current.visibility!) : "—"}
        sub={hasVisibility ? visibilityNote(current.visibility!) : t("detailUnavailable")}
      />
      <DetailCard
        surface={surface}
        icon="☁️"
        caption={t("detailCloudCover")}
        value={typeof cloudCover === "number" ? `${Math.round(cloudCover)}%` : "—"}
        sub={
          typeof cloudCover === "number"
            ? cloudCover >= 80
              ? t("detailOvercast")
              : cloudCover >= 40
              ? t("detailPartlyCloudy")
              : t("detailMostlyClear")
            : t("detailUnavailable")
        }
      />
      <DetailCard
        surface={surface}
        icon="📊"
        caption={t("detailPressure")}
        value={`${Math.round(current.pressure)}`}
        sub={`hPa · ${pressureLabel(current.pressure)}`}
        severity={(current.pressure - 980) / (1050 - 980)}
      />
      <DetailCard
        surface={surface}
        icon="🍃"
        caption={t("detailAirQuality")}
        value={airQuality ? `${airQuality.usAqi}` : "—"}
        sub={
          airQuality
            ? `${airQuality.label} · US AQI · ${airQuality.dominantPollutant}`
            : t("detailLoading")
        }
        severity={airQuality ? Math.min(1, airQuality.usAqi / 300) : undefined}
      />
    </section>
  );
}
