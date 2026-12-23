import { describe, expect, it, vi } from "vitest";
import type { WeatherAlert } from "./alertService";
import {
  formatAlertNotification,
  notifyWeatherAlerts,
} from "./notificationService";

const sampleAlert = (
  id: string,
  severity: WeatherAlert["severity"] = "Severe"
): WeatherAlert => ({
  id,
  title: "Thunderstorm Warning",
  description: "Strong winds and heavy rain expected through the evening.",
  severity,
  effective: Date.UTC(2026, 11, 23, 12, 0),
  expires: Date.UTC(2026, 11, 23, 18, 0),
  regions: ["Cook County, IL"],
  url: "https://api.weather.gov/alerts/1",
});

describe("notificationService", () => {
  it("formats notification titles by severity and truncates long descriptions", () => {
    expect(formatAlertNotification("Chicago", sampleAlert("a1", "Extreme")).title).toBe(
      "EXTREME: Thunderstorm Warning (Chicago)"
    );
    expect(formatAlertNotification("Chicago", sampleAlert("a2", "Severe")).title).toBe(
      "SEVERE: Thunderstorm Warning (Chicago)"
    );
    expect(formatAlertNotification("Chicago", sampleAlert("a3", "Moderate")).title).toBe(
      "Advisory: Thunderstorm Warning (Chicago)"
    );
    expect(formatAlertNotification("Chicago", sampleAlert("a4", "Minor")).title).toBe(
      "Notice: Thunderstorm Warning (Chicago)"
    );

    const longAlert: WeatherAlert = {
      ...sampleAlert("long"),
      description: "A".repeat(300),
    };
    const payload = formatAlertNotification("Chicago", longAlert);
    expect(payload.body.length).toBeLessThanOrEqual(220);
    expect(payload.body.endsWith("...")).toBe(true);
  });

  it("deduplicates already notified alert IDs", async () => {
    const sender = vi.fn(async () => {});
    const newly = await notifyWeatherAlerts(
      "Chicago",
      [sampleAlert("a1"), sampleAlert("a2")],
      ["a1"],
      true,
      sender
    );

    expect(newly).toEqual(["a2"]);
    expect(sender).toHaveBeenCalledTimes(1);
    expect(sender).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "SEVERE: Thunderstorm Warning (Chicago)",
      })
    );
  });

  it("does nothing when disabled", async () => {
    const sender = vi.fn(async () => {});
    const newly = await notifyWeatherAlerts(
      "Chicago",
      [sampleAlert("a1")],
      [],
      false,
      sender
    );
    expect(newly).toEqual([]);
    expect(sender).not.toHaveBeenCalled();
  });

  it("swallows sender errors gracefully", async () => {
    const sender = vi.fn(async () => {
      throw new Error("Tauri unavailable");
    });
    const newly = await notifyWeatherAlerts(
      "Chicago",
      [sampleAlert("a1")],
      [],
      true,
      sender
    );
    expect(newly).toEqual(["a1"]);
  });
});
