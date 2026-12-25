// ── SERVICE LAYER: unit formatting (locked to Fahrenheit / imperial per #80) ──

export function windUnit(): string {
  return "mph";
}

export function degrees(value: number): string {
  return `${Math.round(value)}°`;
}

export function formatVisibility(metres: number): string {
  const miles = metres / 1609.344;
  if (miles < 0.5) return `${Math.round(metres / 0.3048)} ft`;
  return `${miles >= 10 ? Math.round(miles) : miles.toFixed(1)} mi`;
}

export function visibilityNote(metres: number): string {
  if (metres < 1000) return "Very poor (dense fog/haze)";
  if (metres < 4000) return "Poor visibility";
  if (metres < 10000) return "Moderate visibility";
  return "Clear view";
}

export function precipitationAmount(mm: number, unit: "in" | "mm") {
  return unit === "in" ? mm / 25.4 : mm;
}

export function formatPrecipitation(mm?: number | null, unit: "in" | "mm" = "in") {
  if (mm == null || !Number.isFinite(mm)) return "Unavailable";
  const amount = precipitationAmount(mm, unit);
  const rounded = Number(amount.toFixed(unit === "in" ? 2 : 1));
  if (amount > 0 && !rounded) return unit === "in" ? "<0.01 in" : "<0.1 mm";
  return `${rounded} ${unit}`;
}
