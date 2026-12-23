// ── SERVICE LAYER: native desktop notifications for weather alerts ──

import { invoke } from "@tauri-apps/api/core";
import type { WeatherAlert } from "./alertService";

export interface NotificationPayload {
  title: string;
  body: string;
}

export function formatAlertNotification(
  cityName: string,
  alert: WeatherAlert
): NotificationPayload {
  const prefix =
    alert.severity === "Extreme"
      ? "EXTREME"
      : alert.severity === "Severe"
      ? "SEVERE"
      : alert.severity === "Moderate"
      ? "Advisory"
      : "Notice";
  const body =
    alert.description.length > 220
      ? `${alert.description.slice(0, 217).trimEnd()}...`
      : alert.description;
  return {
    title: `${prefix}: ${alert.title} (${cityName})`,
    body,
  };
}

export type NotificationSender = (payload: NotificationPayload) => Promise<void>;

const defaultSender: NotificationSender = async (payload) => {
  try {
    await invoke("send_weather_notification", {
      title: payload.title,
      body: payload.body,
    });
  } catch {
    // Running outside Tauri or notification permission unavailable.
  }
};

/**
 * Dispatches native notifications for alerts whose IDs are not already in
 * `notifiedIds`, and returns the newly notified alert IDs.
 */
export async function notifyWeatherAlerts(
  cityName: string,
  alerts: WeatherAlert[],
  notifiedIds: readonly string[],
  enabled: boolean,
  sender: NotificationSender = defaultSender
): Promise<string[]> {
  if (!enabled || alerts.length === 0) return [];
  const seen = new Set(notifiedIds);
  const newlyNotified: string[] = [];

  for (const alert of alerts) {
    if (seen.has(alert.id)) continue;
    seen.add(alert.id);
    newlyNotified.push(alert.id);
    try {
      await sender(formatAlertNotification(cityName, alert));
    } catch {
      // Never let notification failures break alert loading.
    }
  }

  return newlyNotified;
}
