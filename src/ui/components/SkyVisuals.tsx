import { useId } from "react";

export function SunHorizonArc({
  sunrise,
  sunset,
  nowMs,
}: {
  sunrise: string;
  sunset: string;
  nowMs: number;
}) {
  const id = useId().replace(/:/g, "");
  const sr = new Date(sunrise).getTime();
  const ss = new Date(sunset).getTime();
  const span = Math.max(1, ss - sr);
  const progress = Math.min(1, Math.max(0, (nowMs - sr) / span));
  const isDay = nowMs >= sr && nowMs <= ss;
  const x = 18 + progress * 104;
  const y = 34 - Math.sin(progress * Math.PI) * 20;

  return (
    <svg className="sun-arc" viewBox="0 0 140 50" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="45%" stopColor="#ffe58a" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffd23f" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Horizon line */}
      <line
        x1="0"
        y1="34"
        x2="140"
        y2="34"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1"
      />
      {/* Night curve below horizon */}
      <path
        d="M 2 43 Q 10 43 18 34 M 122 34 Q 130 43 138 43"
        fill="none"
        stroke="rgba(255,255,255,0.24)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Day arc above horizon */}
      <path
        d="M 18 34 Q 70 -6 122 34"
        fill="none"
        stroke="rgba(255,255,255,0.52)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {isDay && (
        <>
          <circle cx={x} cy={y} r="9" fill={`url(#${id})`} />
          <circle cx={x} cy={y} r="3.4" fill="#fff" />
        </>
      )}
    </svg>
  );
}

export function MoonDisc({ fraction }: { fraction: number }) {
  const id = useId().replace(/:/g, "");
  // Approximate visible sunlit crescent/gibbous phase cleanly in SVG
  const f = ((fraction % 1) + 1) % 1;
  const r = 34;
  const cx = 42;
  const cy = 42;
  const phaseAngle = f * 2 * Math.PI;
  const rx = Math.abs(Math.cos(phaseAngle)) * r;
  const waxing = f <= 0.5;
  const litMoreThanHalf = f > 0.25 && f < 0.75;

  const d = `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${waxing ? 1 : 0} ${cx} ${cy + r} A ${rx.toFixed(
    2
  )} ${r} 0 0 ${waxing ? (litMoreThanHalf ? 1 : 0) : litMoreThanHalf ? 0 : 1} ${cx} ${cy - r} Z`;

  return (
    <svg className="moon-disc" viewBox="0 0 84 84" aria-hidden="true">
      <defs>
        <radialGradient id={id + "glow"} cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="rgba(220,232,255,0.2)" />
          <stop offset="100%" stopColor="rgba(220,232,255,0)" />
        </radialGradient>
        <radialGradient id={id + "surface"} cx="42%" cy="38%" r="62%">
          <stop offset="0%" stopColor="#f5f7fc" />
          <stop offset="68%" stopColor="#d2dae8" />
          <stop offset="100%" stopColor="#a7b3c9" />
        </radialGradient>
        <filter id={id + "relief"} colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".10" numOctaves="5" seed="13" />
          <feColorMatrix values="0.92 0 0 0 .37  0.92 0 0 0 .38  0.92 0 0 0 .4  0 0 0 0 1" />
          <feComposite in2="SourceGraphic" operator="in" />
          <feBlend in2="SourceGraphic" mode="multiply" />
        </filter>
      </defs>
      <circle cx={cx} cy={cy} r="41" fill={`url(#${id}glow)`} />
      <circle cx={cx} cy={cy} r={r} fill="rgba(20, 28, 42, 0.72)" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
      {f > 0.02 && f < 0.98 && <path filter={`url(#${id}relief)`} d={d} fill={`url(#${id}surface)`} />}
    </svg>
  );
}

