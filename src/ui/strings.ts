// ── UI LAYER: centralized English UI strings ──
// Keeps copy in one place so future localization is mechanical.

export const STRINGS = {
  // Top bar & app states
  locating: "Locating…",
  detectLocation: "Detect current location",
  refreshWeather: "Refresh weather",
  settings: "Settings",
  addCity: "Add city",
  detectingLocation: "Detecting your location…",
  loadingCity: "Loading {city}…",
  emptyTitle: "Add a city to get started",
  emptyBody:
    "Search for a city to view live conditions, hourly trends, radar, and a 10-day forecast.",
  onboardingFallback:
    "Couldn't detect your location automatically. Tap + Add to choose a city.",
  errorTitle: "Couldn’t load weather",
  errorBody: "Unable to fetch the forecast for {city}.",
  retry: "Retry",
  locationDenied: "Location permission denied. Search for a city instead.",
  locationTimeout: "Location lookup timed out. Try again or search for a city.",
  locationFailed:
    "Couldn't detect your location. Check your connection or search for a city.",

  // Hero header
  updatedJustNow: "Updated just now",
  updatedMinutesAgo: "Updated {minutes} min ago",
  updatedHoursAgo: "Updated {hours} hours ago",
  offlineMinutesAgo: "Offline · Last updated {minutes} min ago",
  offlineHoursAgo: "Offline · Last updated {hours} hours ago",
  stalePrefix: "Stale data · {text}",
  tapToRefresh: "Tap to refresh",

  // Alerts
  alertOfficialLink: "View official NWS alert page ›",

  // City search
  searchPlaceholder: "Search for a city or airport",
  searching: "Searching…",
  clearSearch: "Clear search",
  searchResults: "Search results",
  searchErrorFallback: "Could not reach the geocoding service.",
  searchNoMatches: "No matches for “{query}”.",
  close: "Close",

  // Detail grid captions
  detailUvIndex: "UV Index",
  detailSunrise: "Sunrise",
  detailMoonPhase: "Moon Phase",
  detailWind: "Wind",
  detailWindGusts: "Wind Gusts",
  detailPrecipitation: "Precipitation",
  detailFeelsLike: "Feels Like",
  detailHumidity: "Humidity",
  detailVisibility: "Visibility",
  detailCloudCover: "Cloud Cover",
  detailPressure: "Pressure",
  detailAirQuality: "Air Quality",
  detailUnavailable: "Unavailable",
  detailLoading: "Loading…",
  detailOvercast: "Overcast",
  detailPartlyCloudy: "Partly cloudy",
  detailMostlyClear: "Mostly clear",

  // Settings sheet
  done: "Done",
  settingsDisplay: "Display",
  settingsData: "Data",
  settingsAbout: "About",
  settingsReset: "Reset",
  settingsSavedCities: "Saved Cities ({count})",
  settingsNoCities: "No cities yet.",
  settingsShowRadar: "Show Weather Map",
  settingsShowRadarHint: "Radar, temperature, air quality, wind and satellite layers.",
  settingsShowAlerts: "Show Weather Alerts",
  settingsShowAlertsHint:
    "Surfaces active weather warnings from NOAA/NWS above the forecast.",
  settingsDesktopNotifications: "Desktop Notifications",
  settingsDesktopNotificationsHint:
    "Sends a native OS notification when a new NOAA/NWS alert arrives.",
  settingsShowTray: "System Tray Icon",
  settingsShowTrayHint:
    "Shows a quick weather glance icon in your desktop system tray or menu bar.",
  settingsReducedMotion: "Reduced Motion",
  settingsReducedMotionHint:
    "Disables the animated background and weather particles.",
  settingsAutoRefresh: "Auto-refresh",
  settingsAutoDetect: "Detect Location on First Launch",
  settingsAutoDetectHint:
    "When the app has no saved cities, try to use your current location automatically.",
  settingsAddByCoords: "Add by coordinates",
  settingsClearAll: "Clear All Data",
  settingsConfirmReset:
    "This will delete all saved cities and reset settings to defaults. Continue?",
  settingsCancel: "Cancel",
  settingsRemove: "Remove",
  settingsUndo: "Undo",
} as const;

export type StringKey = keyof typeof STRINGS;

export function t(
  key: StringKey,
  params?: Record<string, string | number>
): string {
  const template: string = STRINGS[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = params[name];
    return value === undefined ? `{${name}}` : String(value);
  });
}
