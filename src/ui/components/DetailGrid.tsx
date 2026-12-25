import { useAppStore } from "../../store/useAppStore";
import { MoonDisc, SunHorizonArc } from "./SkyVisuals";
import { lazy, Suspense, useState } from "react";
import type { City, NormalizedWeather } from "../../data/types";
import type { AirQuality } from "../../services/airQualityService";
import {
  formatDayLength,
  goldenHourText,
  moonPhase,
} from "../../services/astronomyService";
import { DetailCard } from "./DetailCard";
import type { DetailMetric } from "./DetailModal";
import { Icon } from "./Icon";
import {
  degrees, formatPrecipitation,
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

const DetailModal = lazy(async () => ({
  default: (await import("./DetailModal")).DetailModal,
}));

interface Props {
  city: City;
  weather: NormalizedWeather;
  airQuality?: AirQuality | null;
  surface: string;
}

function WindCompass({
  speed,
  direction,
  unit,
}: {
  speed: number;
  direction: number;
  unit: string;
}) {
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  const arrowAngle = (direction + 180) % 360;
  return (
    <svg className="wind-compass" viewBox="0 0 136 136" aria-hidden="true">
      <text x="68" y="14" textAnchor="middle" className="compass-label">
        N
      </text>
      <text x="125" y="71" textAnchor="middle" className="compass-label">
        E
      </text>
      <text x="68" y="129" textAnchor="middle" className="compass-label">
        S
      </text>
      <text x="11" y="71" textAnchor="middle" className="compass-label">
        W
      </text>
      <circle
        cx="68"
        cy="68"
        r="44"
        fill="rgba(255,255,255,0.04)"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1"
      />
      {ticks.map((deg) => {
        const major = deg % 90 === 0;
        const rad = ((deg - 90) * Math.PI) / 180;
        const r1 = major ? 39 : 41;
        const r2 = 44;
        return (
          <line
            key={deg}
            x1={68 + Math.cos(rad) * r1}
            y1={68 + Math.sin(rad) * r1}
            x2={68 + Math.cos(rad) * r2}
            y2={68 + Math.sin(rad) * r2}
            stroke={major ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.26)"}
            strokeWidth={major ? 1.6 : 1}
          />
        );
      })}
      <g transform={`rotate(${arrowAngle} 68 68)`}>
        <line
          x1="68"
          y1="100"
          x2="68"
          y2="39"
          stroke="rgba(255,255,255,0.9)"
          strokeWidth="2"
        />
        <polygon points="68,31 63.5,41 72.5,41" fill="#fff" />
        <circle cx="68" cy="100" r="3.5" fill="none" stroke="#fff" strokeWidth="1.8" />
      </g>
      <circle cx="68" cy="68" r="18" fill="rgba(20, 30, 44, 0.78)" stroke="rgba(255,255,255,0.14)" strokeWidth="0.8" />
      <text x="68" y="66" textAnchor="middle" className="compass-speed">
        {Math.round(speed)}
      </text>
      <text x="68" y="77" textAnchor="middle" className="compass-unit">
        {unit}
      </text>
    </svg>
  );
}

function PressureGauge({ hPa }: { hPa: number }) {
  const min = 980;
  const max = 1050;
  const tNorm = Math.min(1, Math.max(0, (hPa - min) / (max - min)));
  const startDeg = -210;
  const endDeg = 30;
  const ticks = Array.from({ length: 25 }, (_, i) => i / 24);
  const needleDeg = startDeg + tNorm * (endDeg - startDeg);
  const needleRad = (needleDeg * Math.PI) / 180;
  const inHg = (hPa * 0.02953).toFixed(2);

  return (
    <svg className="pressure-gauge" viewBox="0 0 120 90" aria-hidden="true">
      {ticks.map((tk, i) => {
        const deg = startDeg + tk * (endDeg - startDeg);
        const rad = (deg * Math.PI) / 180;
        const major = i % 6 === 0;
        const r1 = major ? 34 : 37;
        const r2 = 43;
        return (
          <line
            key={i}
            x1={60 + Math.cos(rad) * r1}
            y1={50 + Math.sin(rad) * r1}
            x2={60 + Math.cos(rad) * r2}
            y2={50 + Math.sin(rad) * r2}
            stroke={tk <= tNorm ? "rgba(255,255,255,0.82)" : "rgba(255,255,255,0.22)"}
            strokeWidth={major ? 2 : 1.4}
            strokeLinecap="round"
          />
        );
      })}
      {/* Pointer tick on arc */}
      <line
        x1={60 + Math.cos(needleRad) * 29}
        y1={50 + Math.sin(needleRad) * 29}
        x2={60 + Math.cos(needleRad) * 45}
        y2={50 + Math.sin(needleRad) * 45}
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <text x="60" y="51" textAnchor="middle" className="gauge-value">
        {inHg}
      </text>
      <text x="60" y="63" textAnchor="middle" className="gauge-unit">
        inHg
      </text>
      <text x="26" y="84" textAnchor="middle" className="gauge-bound">
        Low
      </text>
      <text x="94" y="84" textAnchor="middle" className="gauge-bound">
        High
      </text>
    </svg>
  );
}

export function DetailGrid({ city, weather, airQuality, surface }: Props) {
  const rainUnit = useAppStore((s) => s.settings.rainUnit);
  const [selectedMetric, setSelectedMetric] = useState<DetailMetric | null>(null);
  const { current, daily } = weather;
  const today = daily[0];
  const uv = today?.uvIndexMax ?? 0;
  const currentMs = new Date(current.time).getTime();
  const moon = moonPhase(new Date(current.time));
  const hasVisibility =
    typeof current.visibility === "number" && Number.isFinite(current.visibility);
  const gusts = current.windGusts;
  const cloudCover = current.cloudCover;
  const feelsSub =
    typeof current.dewPoint === "number"
      ? `Dew point ${degrees(current.dewPoint)}`
      : current.feelsLike < current.temperature
      ? "Feels cooler than actual"
      : "Feels warmer than actual";

  return (
    <>
      <section className="detail-grid fade-in">
        <DetailCard
          surface={surface}
          icon={<Icon name="thermometer" size={13} />}
          caption={t("detailFeelsLike")}
          value={<>{degrees(current.feelsLike)}<small>Actual: {degrees(current.temperature)}</small></>}
          sub={feelsSub}
          onClick={() => setSelectedMetric("feelsLike")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="wind" size={13} />}
          caption={t("detailWind")}
          visual={
            <WindCompass
              speed={current.windSpeed}
              direction={current.windDirection}
              unit={windUnit()}
            />
          }
          sub={`${windDirToCompass(current.windDirection)}${
            typeof gusts === "number" ? ` · Gusts ${Math.round(gusts)} ${windUnit()}` : ""
          }`}
          onClick={() => setSelectedMetric("wind")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="leaf" size={13} />}
          wide
          caption={t("detailAirQuality")}
          value={airQuality ? `${airQuality.usAqi}` : "—"}
          sub={
            airQuality
              ? `${airQuality.label} · US AQI · ${airQuality.dominantPollutant}`
              : airQuality === null ? "Unavailable · Refresh to retry" : t("detailLoading")
          }
          severity={airQuality ? Math.min(1, airQuality.usAqi / 300) : undefined}
          onClick={() => setSelectedMetric("airQuality")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="moon" size={13} />}
          caption={t("detailMoonPhase")}
          visual={<MoonDisc fraction={moon.fraction} />}
          sub={`${moon.name} · ${moon.illumination}% lit`}
          onClick={() => setSelectedMetric("moon")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="sunrise" size={13} />}
          caption={t("detailSunrise")}
          value={today ? clockTime(today.sunrise, weather.timezone) : "—"}
          visual={
            today ? (
              <SunHorizonArc
                sunrise={today.sunrise}
                sunset={today.sunset}
                nowMs={currentMs}
              />
            ) : undefined
          }
          sub={
            today
              ? `Sunset ${clockTime(today.sunset, weather.timezone)} · ${formatDayLength(
                  today.sunrise,
                  today.sunset
                )} · ${goldenHourText(today.sunset, weather.timezone)}`
              : undefined
          }
          onClick={() => setSelectedMetric("sunrise")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="sun" size={13} />}
          caption={t("detailUvIndex")}
          value={Math.round(uv)}
          sub={uvLabel(uv)}
          severity={uv / 11}
          onClick={() => setSelectedMetric("uv")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="calendar" size={13} />}
          caption="Averages"
          value={<>H:{degrees(weather.todayHigh)}<small>L:{degrees(weather.todayLow)}</small></>}
          sub="Compare with historical averages"
          onClick={() => setSelectedMetric("averages")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="droplet" size={13} />}
          caption={t("detailPrecipitation")}
          value={formatPrecipitation(current.precipitation, rainUnit)}
          sub={`${today?.precipProbabilityMax ?? 0}% chance today`}
          onClick={() => setSelectedMetric("precipitation")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="eye" size={13} />}
          caption={t("detailVisibility")}
          value={hasVisibility ? formatVisibility(current.visibility!) : "—"}
          sub={hasVisibility ? visibilityNote(current.visibility!) : t("detailUnavailable")}
          onClick={() => setSelectedMetric("visibility")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="droplet" size={13} />}
          caption={t("detailHumidity")}
          value={`${Math.round(current.humidity)}%`}
          sub={humidityNote(current.humidity)}
          onClick={() => setSelectedMetric("humidity")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="gauge" size={13} />}
          caption={t("detailPressure")}
          visual={<PressureGauge hPa={current.pressure} />}
          sub={pressureLabel(current.pressure)}
          onClick={() => setSelectedMetric("pressure")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="gust" size={13} />}
          caption={t("detailWindGusts")}
          value={typeof gusts === "number" ? `${Math.round(gusts)}` : "—"}
          sub={
            typeof today?.windGustsMax === "number"
              ? `${windUnit()} · Max ${Math.round(today.windGustsMax)}`
              : windUnit()
          }
          onClick={() => setSelectedMetric("gusts")}
        />
        <DetailCard
          surface={surface}
          icon={<Icon name="cloud" size={13} />}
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
          onClick={() => setSelectedMetric("cloudCover")}
        />
      </section>
      {selectedMetric && (
        <Suspense fallback={<div className="sheet-overlay" role="status">Loading details…</div>}>
          <DetailModal
            city={city}
            metric={selectedMetric}
            weather={weather}
            airQuality={airQuality}
            onClose={() => setSelectedMetric(null)}
          />
        </Suspense>
      )}
    </>
  );
}
