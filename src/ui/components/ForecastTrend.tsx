import type { HourlyPoint } from "../../data/types";

interface Props {
  hours: HourlyPoint[];
  metric: "conditions" | "wind" | "precip";
}

/** Small multiples use the same bounds for speed and gusts within each day. */
export function ForecastTrend({ hours, metric }: Props) {
  if (hours.length < 2) return null;
  const wind = metric === "wind";
  const values = hours.map((h) => wind ? h.windSpeed : h.temperature);
  const gusts = hours.map((h) => h.windGusts ?? h.windSpeed);
  const low = wind ? 0 : Math.min(...values);
  const high = wind ? Math.max(...gusts, ...values) : Math.max(...values);
  const x = (i: number) => (i * 120) / (hours.length - 1);
  const line = (v: number[]) =>
    v.map((n, i) => `${x(i)},${26 - (n - low) * 22 / Math.max(1, high - low)}`).join(" ");
  const points = line(values);
  return (
    <svg className="forecast-trend" viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true">
      {metric === "precip" ? hours.map((h, i) => {
        const height = h.precipProbability * 0.26;
        const width = 120 / hours.length;
        return (
          <g key={h.time}>
            <rect x={i * width} y="2" width={width * 0.75} height="26" rx="2"
              fill={h.isDay ? "#ffffff30" : "#10132838"} />
            <rect x={i * width} y={28 - height} width={width * 0.75} height={height} rx="2" fill="#5ac8fa" />
          </g>
        );
      }) : (
        <>
          {wind && <polygon points={line(gusts) + " " + points.split(" ").reverse().join(" ")} fill="#32d9ca42" />}
          <polyline points={points} fill="none" stroke={wind ? "#43e4d5" : "#88dfff"}
            strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
