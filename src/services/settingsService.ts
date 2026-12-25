// ── SERVICE LAYER: app settings defaults + helpers ──

import pkg from "../../package.json";

export interface Settings {
  rainUnit: "in" | "mm";
  /** Disable animated gradient + rain/snow particles + fade-ins. */
  reducedMotion: boolean;
  /** Show or hide the precipitation radar card. */
  showRadar: boolean;
  /** Background auto-refresh interval. 0 = off. */
  autoRefreshMinutes: number;
  /** Try to detect the user's location on first launch. */
  autoDetectOnFirstLaunch: boolean;
  /** Last selected map overlay. */
  radarLayer: "precipitation" | "satellite" | import("./regionService").RegionLayer;
  /** Show weather alerts banner. */
  showAlerts: boolean;
  /** Send native desktop notifications for new weather alerts. */
  enableNotifications: boolean;
  /** Show system tray icon. */
  showTray: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  rainUnit: "in",
  reducedMotion: false,
  showRadar: true,
  autoRefreshMinutes: 15,
  autoDetectOnFirstLaunch: true,
  radarLayer: "precipitation",
  showAlerts: true,
  enableNotifications: true,
  showTray: true,
};

export interface RefreshOption {
  value: number;
  label: string;
}

export const REFRESH_OPTIONS: RefreshOption[] = [
  { value: 0, label: "Off" },
  { value: 5, label: "Every 5 min" },
  { value: 15, label: "Every 15 min" },
  { value: 30, label: "Every 30 min" },
  { value: 60, label: "Every hour" },
];

export const APP_VERSION: string = pkg.version;
