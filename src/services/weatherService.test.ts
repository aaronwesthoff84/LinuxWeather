import { afterEach, describe, expect, it, vi } from "vitest";
import forecastFixture from "../data/__fixtures__/forecast.json";
import * as openMeteoClient from "../data/openMeteoClient";
import type { RawForecastResponse } from "../data/types";
import { forecastDayHours, getWeather, upcomingHours } from "./weatherService";

describe("weatherService", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("normalizes unixtime forecast fixture into UTC ISO timestamps", async () => {
    vi.spyOn(openMeteoClient, "fetchForecast").mockResolvedValue(
      {
        ...forecastFixture,
        hourly: { ...forecastFixture.hourly, uv_index: [0, 2, 3], surface_pressure: [1012, 1013, 1014] },
      } as RawForecastResponse
    );

    const w = await getWeather(35.6762, 139.6503);
    expect(w.timezone).toBe("Asia/Tokyo");
    expect(w.current.time).toBe("2024-05-01T12:00:00.000Z");
    expect(w.current.isDay).toBe(false);
    expect(w.todayHigh).toBe(70.2);
    expect(w.todayLow).toBe(52.1);
    expect(w.hourly).toHaveLength(3);
    expect(w.hourly[0]?.uvIndex).toBe(0);
    expect(w.hourly[1]?.pressure).toBe(1013);
    expect(w.hourly[0]?.visibility).toBe(16093);
    expect(w.daily[0]?.windGustsMax).toBe(20.5);
  });

  it("selects the local calendar day across the spring clock change", async () => {
    vi.spyOn(openMeteoClient, "fetchForecast").mockResolvedValue(
      forecastFixture as RawForecastResponse
    );
    const weather = await getWeather(35.6762, 139.6503);
    const hourly = Array.from({ length: 26 }, (_, i) => ({
      ...weather.hourly[0]!,
      time: new Date(Date.UTC(2026, 2, 8, 5 + i)).toISOString(),
    }));
    const hours = forecastDayHours({ hourly, timezone: "America/Chicago" }, hourly[1]?.time);
    expect(hours).toHaveLength(23);
    expect(hours[0]).toBe(hourly[1]);
    expect(hours[hours.length - 1]).toBe(hourly[23]);
  });

  it("returns upcoming hours starting at the current UTC instant", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2024-05-01T12:00:00.000Z"));
    vi.spyOn(openMeteoClient, "fetchForecast").mockResolvedValue(
      forecastFixture as RawForecastResponse
    );

    const w = await getWeather(35.6762, 139.6503);
    const hours = upcomingHours(w, 24);
    expect(hours[0]?.time).toBe("2024-05-01T11:00:00.000Z");
  });

  it("returns empty array when all cached hours are expired", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    vi.spyOn(openMeteoClient, "fetchForecast").mockResolvedValue(
      forecastFixture as RawForecastResponse
    );

    const w = await getWeather(35.6762, 139.6503);
    expect(upcomingHours(w, 24)).toEqual([]);
  });

  it("throws on malformed payload instead of crashing downstream", async () => {
    vi.spyOn(openMeteoClient, "fetchForecast").mockResolvedValue(
      {} as RawForecastResponse
    );
    await expect(getWeather(0, 0)).rejects.toThrow(/incomplete/i);
  });
});
