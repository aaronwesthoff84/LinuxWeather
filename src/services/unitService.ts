// ── SERVICE LAYER: unit formatting (state itself lives in the store) ──

import type { TemperatureUnit } from "../data/types";

export function unitSymbol(unit: TemperatureUnit): string {
  return unit === "fahrenheit" ? "°F" : "°C";
}

export function windUnit(unit: TemperatureUnit): string {
  return unit === "fahrenheit" ? "mph" : "km/h";
}

export function degrees(value: number): string {
  return `${Math.round(value)}°`;
}

export function formatVisibility(metres: number, unit: TemperatureUnit): string {
  if (unit === "fahrenheit") {
    const miles = metres / 1609.344;
    if (miles < 0.5) return `${Math.round(metres)} m`;
    return `${miles >= 10 ? Math.round(miles) : miles.toFixed(1)} mi`;
  }
  if (metres < 1000) return `${Math.round(metres)} m`;
  const km = metres / 1000;
  return `${km >= 10 ? Math.round(km) : km.toFixed(1)} km`;
}

export function visibilityNote(metres: number): string {
  if (metres < 1000) return "Very poor (dense fog/haze)";
  if (metres < 4000) return "Poor visibility";
  if (metres < 10000) return "Moderate visibility";
  return "Clear view";
}
