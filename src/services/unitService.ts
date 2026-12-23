// ── SERVICE LAYER: unit formatting (locked to Fahrenheit / imperial per #80) ──

export function windUnit(): string {
  return "mph";
}

export function degrees(value: number): string {
  return `${Math.round(value)}°`;
}

export function formatVisibility(metres: number): string {
  const miles = metres / 1609.344;
  if (miles < 0.5) return `${Math.round(metres)} m`;
  return `${miles >= 10 ? Math.round(miles) : miles.toFixed(1)} mi`;
}

export function visibilityNote(metres: number): string {
  if (metres < 1000) return "Very poor (dense fog/haze)";
  if (metres < 4000) return "Poor visibility";
  if (metres < 10000) return "Moderate visibility";
  return "Clear view";
}
