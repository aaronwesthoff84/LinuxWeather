import { getMoonIllumination } from "suncalc";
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
  const info = getMoonIllumination(date);
  const fraction = info.phase;
  const illumination = Math.round(info.fraction * 100);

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

// Convert local calendar components to a wall-clock timestamp, independent of the desktop zone.
export function localClock(timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone, hourCycle: "h23", year: "numeric", month: "numeric",
    day: "numeric", hour: "numeric", minute: "numeric",
  });
  return (date: Date) => {
    const fields = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, Number(p.value)]));
    return Date.UTC(fields.year!, fields.month! - 1, fields.day!, fields.hour!, fields.minute!);
  };
}

// Find each half-cycle crossing to within one minute, including the wrap at new moon.
export function lunarEvents(start: number, end: number) {
  const events: { name: string; time: number }[] = [];
  const half = (ms:number) => getMoonIllumination(new Date(ms)).phase >= 0.5;
  for (let t = start; t < end; t += MS_PER_DAY) {
    let lo = t, hi = Math.min(t + MS_PER_DAY, end);
    const before = half(lo);
    if (half(hi) === before) continue;
    while (hi - lo > 30000) {
      const mid = (lo+hi)/2;
      if (half(mid) === before) lo = mid;
      else hi = mid;
    }
    events.push({name: before ? "New Moon" : "Full Moon",time: Math.round((lo+hi)/2)});
  }
  return events;
}
