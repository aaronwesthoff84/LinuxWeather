import { useId } from "react";
import { bucketFor } from "../../data/weatherCodes";

interface Props {
  code: number;
  isDay: boolean;
  size?: number;
  className?: string;
}

/**
 * Glossy multi-tone SVG weather icons inspired by iOS/macOS Weather.
 */
export function WeatherIcon({ code, isDay, size = 24, className }: Props) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const bucket = bucketFor(code);
  const isPartly = code === 1 || code === 2 || code === 51 || code === 53 || code === 61 || code === 80;
  const isHeavyRain = code === 65 || code === 81 || code === 82 || code === 55;

  const common = {
    width: size,
    height: size,
    viewBox: "0 0 32 32",
    className,
    "aria-hidden": true,
  };

  if (bucket === "clear" && isDay && code === 0) {
    return (
      <svg {...common}>
        <defs>
          <radialGradient id={`sg-${id}`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#fff4a8" />
            <stop offset="55%" stopColor="#ffd23f" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
        </defs>
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d="M16 3v3" transform={`rotate(${45 * i} 16 16)`} stroke="#ffce25" strokeWidth="2.3" strokeLinecap="round" />
        ))}
        <circle cx="16" cy="16" r="7.5" fill={`url(#sg-${id})`} />
      </svg>
    );
  }

  if (bucket === "clear" && !isDay) {
    return (
      <svg {...common}>
        <defs>
          <linearGradient id={`mg-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f5f8ff" />
            <stop offset="100%" stopColor="#e6ecff" />
          </linearGradient>
        </defs>
        <path
          transform="translate(-3 -4) scale(1.25)" d="M21.8 18.8A8.5 8.5 0 0 1 13.2 7.2a8.6 8.6 0 1 0 8.6 11.6z"
          fill={`url(#mg-${id})`}
        />
        <circle cx="22.5" cy="9.5" r="1.1" fill="#e6eeff" opacity="0.9" />
        <circle cx="25.5" cy="13.5" r="0.7" fill="#e6eeff" opacity="0.7" />
      </svg>
    );
  }

  // Shared glossy cloud shape path
  const cloudDefs = (dark = false) => (
    <linearGradient id={`cg-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor={dark ? "#d4dce6" : "#ffffff"} />
      <stop offset="65%" stopColor={dark ? "#95a3b5" : "#dce5f0"} />
      <stop offset="100%" stopColor={dark ? "#6d7b8f" : "#b8c7d9"} />
    </linearGradient>
  );

  const cloudPath = (
    <path
      d="M9.5 22.5h13.2a4.6 4.6 0 0 0 .5-9.17 6.3 6.3 0 0 0-12.1-1.35A4.9 4.9 0 0 0 9.5 22.5z"
      fill={`url(#cg-${id})`}
    />
  );

  if (bucket === "clear" && isDay && code === 1) {
    return (
      <svg {...common}>
        <defs>
          <radialGradient id={`sg-${id}`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#fff4a8" />
            <stop offset="55%" stopColor="#ffd23f" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
          {cloudDefs(false)}
        </defs>
        <circle cx="19.5" cy="11.5" r="6.8" fill={`url(#sg-${id})`} />
        <g transform="translate(-1.5, 1.5) scale(0.92)">{cloudPath}</g>
      </svg>
    );
  }

  if (bucket === "cloudy") {
    return (
      <svg {...common}>
        <defs>
          {cloudDefs(!isPartly && !isDay)}
          <radialGradient id={`sg-${id}`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#fff4a8" />
            <stop offset="55%" stopColor="#ffd23f" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
          <linearGradient id={`mg-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f5f8ff" />
            <stop offset="100%" stopColor="#e6ecff" />
          </linearGradient>
        </defs>
        {isPartly && isDay && <circle cx="20.5" cy="11" r="5.6" fill={`url(#sg-${id})`} />}
        {isPartly && !isDay && (
          <path
            d="M23.5 14.5A5.5 5.5 0 0 1 18 7a5.6 5.6 0 1 0 5.5 7.5z"
            fill={`url(#mg-${id})`}
          />
        )}
        {!isPartly && (
          <g transform="translate(5, -3) scale(0.72)" opacity="0.72">
            <path
              d="M9.5 22.5h13.2a4.6 4.6 0 0 0 .5-9.17 6.3 6.3 0 0 0-12.1-1.35A4.9 4.9 0 0 0 9.5 22.5z"
              fill={isDay ? "#d6e0ec" : "#8090a6"}
            />
          </g>
        )}
        {cloudPath}
      </svg>
    );
  }

  if (bucket === "fog") {
    return (
      <svg {...common}>
        <defs>{cloudDefs(false)}</defs>
        <g transform="translate(0, -2.5)">{cloudPath}</g>
        <line x1="7" y1="22.5" x2="25" y2="22.5" stroke="#d9e3ee" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
        <line x1="9" y1="26" x2="23" y2="26" stroke="#c3d0df" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
      </svg>
    );
  }

  if (bucket === "rain") {
    return (
      <svg {...common}>
        <defs>
          {cloudDefs(isHeavyRain || !isDay)}
          <radialGradient id={`sg-${id}`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#fff4a8" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
        </defs>
        {isPartly && isDay && <circle cx="21" cy="9.5" r="4.8" fill={`url(#sg-${id})`} />}
        <g transform="translate(0, -3)">{cloudPath}</g>
        <line x1="11.5" y1="22" x2="10" y2="26.5" stroke="#6ec6ff" strokeWidth="2" strokeLinecap="round" />
        <line x1="16.5" y1="22.5" x2="15" y2="27.5" stroke="#6ec6ff" strokeWidth="2" strokeLinecap="round" />
        <line x1="21.5" y1="22" x2="20" y2="26.5" stroke="#6ec6ff" strokeWidth="2" strokeLinecap="round" />
        {isHeavyRain && (
          <line x1="14" y1="25" x2="13" y2="28.5" stroke="#8ad4ff" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
        )}
      </svg>
    );
  }

  if (bucket === "snow") {
    return (
      <svg {...common}>
        <defs>{cloudDefs(false)}</defs>
        <g transform="translate(0, -3)">{cloudPath}</g>
        <circle cx="11" cy="23.8" r="1.6" fill="#eaf5ff" />
        <circle cx="16" cy="25.5" r="1.8" fill="#ffffff" />
        <circle cx="21" cy="23.8" r="1.6" fill="#eaf5ff" />
        <circle cx="13.5" cy="28" r="1.2" fill="#d9ecff" opacity="0.9" />
        <circle cx="18.8" cy="28" r="1.2" fill="#d9ecff" opacity="0.9" />
      </svg>
    );
  }

  // Thunder
  return (
    <svg {...common}>
      <defs>
        {cloudDefs(true)}
        <linearGradient id={`lg-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff28a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <g transform="translate(0, -3)">{cloudPath}</g>
      <path d="M17.5 18.5L13.5 24h3.2l-1.2 5.2L20.5 22.8h-3.3l1.6-4.3z" fill={`url(#lg-${id})`} />
      <line x1="9.5" y1="22.5" x2="8.4" y2="26" stroke="#6ec6ff" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="23" y1="22.5" x2="21.9" y2="26" stroke="#6ec6ff" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
