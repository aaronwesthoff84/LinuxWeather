import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { DailyComparison } from "../ui/components/DailyComparison";
import fixture from "../data/__fixtures__/forecast.json";
import type { RawForecastResponse } from "../data/types";
import * as client from "../data/openMeteoClient";
import { getWeather } from "./weatherService";
import { comparisonValues, fullDayHours, rollingPrecipitation, stats } from "./dailyStats";
import { climateSummary } from "./climateService";

async function sample() {
  const raw = structuredClone(fixture) as RawForecastResponse;
  raw.current.time = raw.daily.time[1]!;
  raw.daily.precipitation_sum = [24, 48];
  const mock = vi.spyOn(client, "fetchForecast").mockResolvedValue(raw);
  try {
    const weather = await getWeather(35, 139);
    const start = Date.parse(weather.yesterday!.date);
    weather.hourly = Array.from({ length: 49 }, (_, index) => ({
      ...weather.hourly[0]!,
      time: new Date(start + index * 3600000).toISOString(),
      humidity: index < 24 ? 85 : index % 2 ? 56 : 50,
      visibility: index === 30 ? 32187 : 16093,
      precipitation: index <= 24 ? 1 : 2,
    }));
    weather.daily.push({ ...weather.daily[0]!, date: weather.hourly[48]!.time });
    return weather;
  } finally {
    mock.mockRestore();
  }
}

describe("weather popup data", () => {
  it("keeps yesterday separate and renders a comparison of daily means", async () => {
    const weather = await sample();
    expect(weather.yesterday?.precipitationTotal).toBe(24);
    expect(weather.daily[0]?.precipitationTotal).toBe(48);
    expect(weather.todayHigh).toBe(fixture.daily.temperature_2m_max[1]);
    const html = renderToStaticMarkup(createElement(DailyComparison, { weather, dayIndex: 0, metric: "humidity" }));
    for (const text of ["Daily Comparison", "Today", "Yesterday", "53%", "85%", "lower than"]) {
      expect(html).toContain(text);
    }
    const day = weather.daily[0]!;
    expect(comparisonValues(day, fullDayHours(weather, day)).visibility).toBe(20);
  });

  it("does not turn missing data or partial days into zero comparisons", async () => {
    const weather = await sample();
    weather.hourly.shift();
    expect(fullDayHours(weather, weather.yesterday)).toEqual([]);
    expect(stats([50, null])).toBeNull();
    expect(stats([0, 0])?.mean).toBe(0);
    const html = renderToStaticMarkup(createElement(DailyComparison, { weather, dayIndex: 0, metric: "humidity" }));
    expect(html).toContain("Two complete days");
    expect(html).not.toContain("comparison-row");
  });

  it("sums the last and next 24 hourly amounts without double-counting the boundary", async () => {
    const weather = await sample();
    expect(rollingPrecipitation(weather)).toEqual({ past: 24, next: 48 });
    weather.hourly.pop();
    expect(rollingPrecipitation(weather).next).toBeNull();
  });

  it("uses same-date highs and monthly totals including leap day", () => {
    const days = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2024, 0, i + 1)).toISOString().slice(0, 10));
    const result = climateSummary({
      time: days, temperature_2m_min: days.map(() => 20),
      temperature_2m_max: days.map((d) => d.endsWith("02-29") ? 50 : 40),
      precipitation_sum: days.map(() => 1),
    }, "2028-02-29");
    expect(result.high).toBe(50);
    expect(result.months[1]?.rain).toBe(29);
    expect(result.months[0]?.rain).toBe(31);
  });
});
