import { useId, useState, type PointerEvent } from "react";
import type { HourlyPoint } from "../../data/types";
import { chartIndex, smoothPath } from "../../utils/chart";
import { windDirToCompass } from "../../utils/format";
import { WeatherIcon } from "./WeatherIcon";

interface ChartProps {
  values: number[];
  labels: string[];
  color: string;
  unit: string;
  title?: string;
  secondary?: number[];
  secondaryName?: string;
  secondaryColor?: string;
  band?: [number, number][];
  precision?: number;
  currentIndex?: number;
  minOverride?: number;
  maxOverride?: number;
  hours?: HourlyPoint[];
  kind?:
    | "conditions"
    | "wind"
    | "pressure"
    | "humidity"
    | "visibility"
    | "uv"
    | "rain"
    | "chance"
    | "sun";
  bars?: boolean;
}

export function BarChart(props: ChartProps) {
  return <SeriesChart minOverride={0} maxOverride={100} {...props} bars />;
}

const left = 18,
  right = 506,
  top = 14,
  bottom = 262,
  width = 560;
const uvZones = [
  [0, "Low"],
  [3, "Moderate"],
  [6, "High"],
  [8, "Very High"],
  [11, "Extreme"],
] as const;

export function SeriesChart({
  values,
  labels,
  color,
  unit,
  title = "Hourly forecast",
  secondary,
  secondaryName,
  secondaryColor,
  band,
  precision = 0,
  currentIndex = -1,
  minOverride,
  maxOverride,
  kind,
  hours,
  bars,
}: ChartProps) {
  const id = useId().replace(/:/g, "");
  const [cursor, setCursor] = useState<number | null>(null);
  const n = values.length;
  if (n < 2 || !values.every(Number.isFinite)) return <p>Hourly data unavailable.</p>;
  const other = secondary?.every(Number.isFinite) ? secondary : undefined;
  const bounds = band?.length === n ? band : undefined;
  const all = [...values, ...(other ?? []), ...(bounds?.flat() ?? [])];
  const low = minOverride ?? Math.floor(Math.min(...all)) - 2;
  const high = maxOverride ?? Math.ceil(Math.max(...all)) + 2;
  const span = Math.max(0.01, high - low);
  const step = (right - left) / (n - 1);
  const x = (i: number) => left + step * i;
  const y = (v: number) => bottom - ((v - low) / span) * (bottom - top);
  const line = (list: number[]) => smoothPath(list.map(y), x);
  const path = line(values);
  const plot = path + ` L${right} ${bottom} H${left}Z`;
  const selected = cursor == null ? -1 : Math.min(n - 1, cursor);
  const active = selected >= 0 ? selected : currentIndex;
  const currentX = currentIndex >= 0 ? x(currentIndex) : left;
  const show = (value: number) => value.toFixed(precision) + unit;
  const reading = (i: number) => {
    const direction =
      kind === "wind" && hours?.[i] ? " " + windDirToCompass(hours[i]!.windDirection) : "";
    const extra = other ? ` · ${secondaryName ?? "Other"} ${show(other[i]!)}` : "";
    const normal = bounds ? ` · Normal ${show(bounds[i]![0])}–${show(bounds[i]![1])}` : "";
    const amount =
      kind === "rain" && values[i]! > 0 && Number(values[i]!.toFixed(precision)) === 0
        ? "<" + show(10 ** -precision)
        : show(values[i]!);
    return `${labels[i]} · ${secondaryName ? title + " " : ""} ${amount}${direction}${extra}${normal}`;
  };
  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (width * (e.clientX - rect.left)) / rect.width;
    setCursor(chartIndex((px - left) / (right - left), n));
  };
  const ticks = Array.from(
    new Set([0, Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4), n - 1])
  );
  const stripStride = kind === "humidity" || kind === "rain" ? 4 : 2;
  const rainScale = unit.trim() === "mm" ? 25.4 : 1;
  const rainLevels = [0, 0.1 * rainScale, 0.3 * rainScale, high];
  const levels =
    kind === "uv"
      ? uvZones.map(([v]) => v)
      : kind === "rain"
        ? rainLevels
        : Array.from({ length: 5 }, (_, i) => low + (span * i) / 4);
  const fill =
    kind === "humidity"
      ? ["#307cff", "#279ef3", "#55ce74"]
      : kind === "uv"
        ? ["#ff427b", "#f2d22c", "#4ce674"]
        : kind === "wind"
          ? ["#11e2b4", "#0aabb4", "#2978ca"]
          : kind === "pressure"
            ? ["#da48fd", "#b631df", "#7134ad"]
            : kind === "sun"
              ? ["#8592ff", "#484580", "#1c1c1e"]
              : [color, color, color];
  const outline = kind === "humidity" ? "#408ff7" : kind === "wind" ? "#12d6bc" : color;
  const peak = values.indexOf(Math.max(...values)),
    trough = values.indexOf(Math.min(...values));
  const last = Math.max(0, active);
  return (
    <div
      className="forecast-plot"
      role="slider"
      aria-label={title}
      tabIndex={0}
      aria-valuemin={0}
      aria-valuemax={n - 1}
      aria-valuenow={last}
      aria-valuetext={reading(last)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        scrub(e);
      }}
      onPointerMove={scrub}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && !e.currentTarget.hasPointerCapture(e.pointerId))
          setCursor(null);
      }}
      onPointerCancel={() => setCursor(null)}
      onBlur={() => setCursor(null)}
      onKeyDown={(e) => {
        const next: Record<string, number> = {
          ArrowLeft: last - 1,
          ArrowRight: last + 1,
          ArrowUp: last + 1,
          ArrowDown: last - 1,
          Home: 0,
          End: n - 1,
        };
        const value = next[e.key];
        if (value !== undefined) {
          e.preventDefault();
          setCursor(Math.max(0, Math.min(n - 1, value)));
        }
      }}
    >
      <div className="plot-readings" aria-hidden="true">
        {values.map((v, i) => {
          if (i % stripStride) return null;
          const h = hours?.[i];
          const diff = v - (values[i - 1] ?? v);
          return (
            <span key={i} style={{ left: `${(100 * x(i)) / width}%` }}>
              {kind === "conditions" && h ? (
                <WeatherIcon code={h.weatherCode} isDay={h.isDay} size={19} />
              ) : kind === "wind" && h ? (
                <b style={{ transform: `rotate(${h.windDirection + 180}deg)` }}>↑</b>
              ) : kind === "pressure" ? (
                Math.abs(diff) < 0.003 ? (
                  "="
                ) : diff > 0 ? (
                  "↑"
                ) : (
                  "↓"
                )
              ) : (
                v.toFixed(precision) + (unit === "%" || unit === "°" ? unit : "")
              )}
            </span>
          );
        })}
      </div>
      <svg className="ios-modal-chart" viewBox="0 0 560 296" aria-hidden="true">
        <defs>
          <linearGradient
            id={id + "fill"}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1={top}
            x2="0"
            y2={bottom}
          >
            <stop stopColor={fill[0]} stopOpacity=".6" />
            <stop offset=".58" stopColor={fill[1]} stopOpacity=".37" />
            <stop
              offset="1"
              stopColor={fill[2]}
              stopOpacity={kind === "humidity" || kind === "uv" ? ".35" : ".05"}
            />
          </linearGradient>
          <linearGradient
            id={id + "uv"}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1={bottom}
            x2="0"
            y2={top}
          >
            {["#52e577", "#f7e043", "#ff993c", "#ff4f60", "#ca64ff"].map((c, i) => (
              <stop key={c} offset={Math.min(1, [0, 3, 6, 8, 11][i]! / span)} stopColor={c} />
            ))}
          </linearGradient>
          <clipPath id={id + "future"}>
            <rect x={currentX} width={right - currentX + 2} height={bottom + 2} />
          </clipPath>
        </defs>
        {bounds && (
          <path
            fill="#37b7e7"
            opacity=".38"
            d={
              line(bounds.map((b) => b[1])) +
              " " +
              smoothPath(bounds.map((b) => y(b[0])).reverse(), (i) => x(n - 1 - i)).replace(
                /^M/,
                "L"
              ) +
              "Z"
            }
          />
        )}
        {kind === "sun" && (
          <rect
            x={left}
            width={right - left}
            y={top}
            height={y(0) - top}
            fill={`url(#${id}fill)`}
            opacity=".46"
          />
        )}
        {levels.map((v, i) => (
          <g key={i}>
            <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke="#ffffff21" />
            <text className="ios-chart-axis" x={558} y={y(v) + 5} textAnchor="end">
              {v.toFixed(precision)}
              {unit === "%" || unit === "°" ? unit : ""}
            </text>
          </g>
        ))}
        {kind === "uv" &&
          uvZones.map(([v, label], i) => (
            <g key={label}>
              <rect
                x={left}
                y={y(uvZones[i + 1]?.[0] ?? high)}
                width={right - left}
                height={Math.max(0, y(v) - y(uvZones[i + 1]?.[0] ?? high))}
                fill={["#52e577", "#f7e043", "#ff993c", "#ff4f60", "#ca64ff"][i]}
                opacity=".045"
              />
              <text x={left + 5} y={Math.max(top + 13, y(v) - 6)} className="ios-chart-axis">
                {label}
              </text>
            </g>
          ))}
        {ticks.map((i) => (
          <g key={i}>
            <line
              x1={x(i)}
              x2={x(i)}
              y1={top}
              y2={bottom}
              stroke="#ffffff21"
              strokeDasharray="3 4"
            />
            <text
              className="ios-chart-axis"
              x={x(i)}
              y="287"
              textAnchor={i === 0 ? "start" : "middle"}
            >
              {labels[i]}
            </text>
          </g>
        ))}
        {kind === "sun" && (
          <path d={`M${left} ${y(0)}H${right}`} stroke="#ffffff88" strokeWidth="1.4" />
        )}
        {bars ? (
          values.map((v, i) => (
            <rect
              key={i}
              x={x(i) - step * 0.37}
              width={step * 0.74}
              y={y(v)}
              height={Math.max(0, bottom - y(v))}
              rx={3}
              fill={color}
              opacity={i < currentIndex ? 0.45 : 0.95}
            />
          ))
        ) : (
          <>
            {kind !== "sun" && <path d={plot} fill={`url(#${id}fill)`} />}
            {other && (
              <>
                {kind === "wind" && (
                  <path
                    d={
                      line(other) +
                      " " +
                      smoothPath(values.map(y).reverse(), (i) => x(n - 1 - i)).replace(/^M/, "L") +
                      "Z"
                    }
                    fill="#33e6cd"
                    opacity=".24"
                  />
                )}
                <path
                  d={line(other)}
                  fill="none"
                  stroke={secondaryColor}
                  strokeWidth="2.2"
                  strokeDasharray="5 5"
                />
              </>
            )}
            {currentIndex > 0 && (
              <rect
                x={left}
                y={top}
                width={currentX - left}
                height={bottom - top}
                fill="#1c1c1e"
                opacity=".46"
              />
            )}
            <g
              fill="none"
              stroke={kind === "uv" ? `url(#${id}uv)` : outline}
              strokeWidth="3.2"
              strokeLinecap="round"
            >
              <path d={path} strokeDasharray="5 8" opacity=".52" />
              <path d={path} clipPath={`url(#${id}future)`} />
            </g>
            {kind === "conditions" &&
              peak !== trough &&
              [peak, trough].map((i) => (
                <text
                  key={i}
                  x={x(i)}
                  y={y(values[i]!) - 10}
                  fill="white"
                  textAnchor="middle"
                  fontSize={15}
                >
                  {i === peak ? "H" : "L"}
                </text>
              ))}
          </>
        )}
        {kind === "rain" &&
          ["Light", "Moderate", "Heavy"].map((label, i) => (
            <text
              key={label}
              className="ios-chart-axis plot-intensity"
              x={left + 5}
              y={y((rainLevels[i]! + rainLevels[i + 1]!) / 2) + 4}
            >
              {label}
            </text>
          ))}
        {active >= 0 && active < n && (
          <>
            <path d={`M${x(active)} ${top}V${bottom}`} stroke="#ffffff99" />
            <circle
              cx={x(active)}
              cy={y(values[active]!)}
              r="5"
              fill="white"
              stroke="#161619"
              strokeWidth="2"
            />
          </>
        )}
      </svg>
      {selected >= 0 && (
        <div
          role="tooltip"
          className="plot-tip"
          style={{
            left: `${(100 * x(selected)) / width}%`,
            transform: `translateX(-${(100 * x(selected)) / width}%)`,
          }}
        >
          {reading(selected)}
        </div>
      )}
    </div>
  );
}
