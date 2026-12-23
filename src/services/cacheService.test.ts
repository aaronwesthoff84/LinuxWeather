import { describe, expect, it } from "vitest";
import type { NormalizedWeather } from "../data/types";
import { trimWeatherForCache } from "./cacheService";

describe("cacheService", () => {
  it("trims large hourly arrays down to 48 hours and 10 days", () => {
    const baseMs = Date.now();
    const hourly = Array.from({ length: 240 }, (_, i) => ({
      time: new Date(baseMs + i * 3600_000).toISOString(),
      temperature: 60,
      weatherCode: 0,
      isDay: true,
      precipProbability: 0,
      apparentTemperature: 60,
      humidity: 50,
      windSpeed: 5,
      windDirection: 180,
    }));
    const daily = Array.from({ length: 14 }, (_, i) => ({
      date: new Date(baseMs + i * 86_400_000).toISOString(),
      weatherCode: 0,
      tempMax: 70,
      tempMin: 50,
      sunrise: new Date(baseMs).toISOString(),
      sunset: new Date(baseMs).toISOString(),
      uvIndexMax: 5,
      precipProbabilityMax: 0,
      windMax: 10,
    }));
    const sample: NormalizedWeather = {
      timezone: "America/Chicago",
      current: {
        time: new Date(baseMs).toISOString(),
        temperature: 60,
        feelsLike: 60,
        humidity: 50,
        isDay: true,
        precipitation: 0,
        weatherCode: 0,
        windSpeed: 5,
        windDirection: 180,
        pressure: 1015,
      },
      hourly,
      daily,
      todayHigh: 70,
      todayLow: 50,
    };

    const trimmed = trimWeatherForCache(sample);
    expect(trimmed.hourly).toHaveLength(48);
    expect(trimmed.daily).toHaveLength(10);
  });
});
