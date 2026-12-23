// ── SERVICE LAYER: pure sun & moon calculations (#76) ──

import { clockTime } from "../utils/format";

export interface MoonPhaseInfo {
  name: string;
  emoji: string;
  /** Illumination percentage 0..100. */
  illumination: number;
  /** Phase fraction 0..1 (0 = New, 0.5 = Full). */
  fraction: number;
}

const SYNODIC_MONTH_DAYS = 29.53058867;
// Known new moon: 2000-01-06T18:14:00Z
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
const MS_PER_DAY = 86_400_000;

export function formatDayLength(sunriseIso: string, sunsetIso: string): string {
  const diffMs = new Date(sunsetIso).getTime() - new Date(sunriseIso).getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return "—";
  const totalMinutes = Math.round(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m`;
}

export function goldenHourText(
  sunsetIso: string,
  timeZone?: string
): string {
  const sunsetMs = new Date(sunsetIso).getTime();
  if (!Number.isFinite(sunsetMs)) return "";
  const start = new Date(sunsetMs - 60 * 60_000).toISOString();
  return `Golden hr ${clockTime(start, timeZone)}`;
}

export function moonPhase(date: Date = new Date()): MoonPhaseInfo {
  const daysSince = (date.getTime() - KNOWN_NEW_MOON_MS) / MS_PER_DAY;
  const fraction =
    ((daysSince % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS /
    SYNODIC_MONTH_DAYS;
  const illumination = Math.round(((1 - Math.cos(fraction * 2 * Math.PI)) / 2) * 100);

  let name: string;
  let emoji: string;
  if (fraction < 0.0625 || fraction >= 0.9375) {
    name = "New Moon";
    emoji = "🌑";
  } else if (fraction < 0.1875) {
    name = "Waxing Crescent";
    emoji = "🌒";
  } else if (fraction < 0.3125) {
    name = "First Quarter";
    emoji = "🌓";
  } else if (fraction < 0.4375) {
    name = "Waxing Gibbous";
    emoji = "🌔";
  } else if (fraction < 0.5625) {
    name = "Full Moon";
    emoji = "🌕";
  } else if (fraction < 0.6875) {
    name = "Waning Gibbous";
    emoji = "🌖";
  } else if (fraction < 0.8125) {
    name = "Last Quarter";
    emoji = "🌗";
  } else {
    name = "Waning Crescent";
    emoji = "🌘";
  }

  return { name, emoji, illumination, fraction };
}
