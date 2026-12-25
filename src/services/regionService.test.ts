import { describe, expect, it } from "vitest";
import { interpolate, palette, sampleFrame, SIDE } from "./regionService";
import { chartIndex, smoothPath } from "../utils/chart";
import { hourlyPercentiles } from "./climateService";
import { lunarEvents } from "./astronomyService";

describe("regional maps", () => {
  it("interpolates projected samples and never extends beyond the grid", () => {
    const grid = Array.from({ length: SIDE * SIDE }, (_, i) => ({ value: i, u: i, v: -i }));
    expect(interpolate(grid, 0, 0)).toEqual(grid[0]);
    expect(interpolate(grid, 1, 1)).toEqual(grid[grid.length - 1]);
    expect(interpolate(grid, 0.5, 0.5)).toEqual(grid[24]);
    expect(interpolate(grid, 1 / 12, 1 / 12)?.value).toBeCloseTo(4);
    expect(interpolate(grid, 1.1, 0)).toBeNull();
    expect(interpolate([null, ...grid.slice(1)], 0.01, 0.01)).toBeNull();
  });
  it("moves wind from the reported bearing even when it crosses north", () => {
    const locations = [359, 1, 90, 180].map((direction) => ({
      hourly: {
        time: [0],
        wind_direction_10m: [direction],
        wind_speed_10m: [10],
        temperature_2m: [0],
        us_aqi: [null],
      },
    }));
    const data = { times: [0], locations };
    const wind = sampleFrame(data, "wind", 0);
    expect(wind[0]!.v).toBeGreaterThan(9.9);
    expect(wind[1]!.v).toBeGreaterThan(9.9);
    expect(wind[2]!.u).toBeCloseTo(-10);
    expect(wind[3]!.v).toBeCloseTo(-10);
    expect(sampleFrame(data, "temperature", 0)[0]?.value).toBe(0);
    expect(sampleFrame(data, "airQuality", 0)[0]).toBeNull();
  });
  it("uses distinct colors for different weather values", () => {
    for (const key of ["wind", "temperature", "airQuality"] as const) {
      const colors = palette(key);
      expect(colors[40]).not.toEqual(colors[100]);
    }
  });
});

describe("forecast plots", () => {
  it("clips drags at chart ends and handles DST hour counts", () => {
    expect(chartIndex(-1, 23)).toBe(0);
    expect(chartIndex(0.5, 25)).toBe(12);
    expect(chartIndex(1.4, 24)).toBe(23);
  });
  it("keeps the tangent flat at local maxima", () => {
    expect(smoothPath([0, 3, 0], (i) => 3 * i)).toBe("M0 0 C1 1 2 3 3 3 C4 3 5 1 6 0");
  });
  it("computes a separate range for each local hour without treating null as zero", () => {
    const hourly = hourlyPercentiles(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
        hourly: {
          time: ["2024-01-01T05:00", "2024-01-01T06:00"],
          temperature_2m: [n, n === 1 ? null : n + 20],
        },
      }))
    );
    expect(hourly[5]).toEqual([2, 9]);
    expect(hourly[6]).toEqual([22, 30]);
    expect(hourly[7]).toBeNull();
  });
  it("places the January 2000 new moon within five minutes of the reference", () => {
    const result = lunarEvents(Date.UTC(2000, 0, 1), Date.UTC(2000, 1, 1));
    expect(result.map((e) => e.name)).toEqual(["New Moon", "Full Moon"]);
    expect(Math.abs(result[0]!.time - Date.UTC(2000, 0, 6, 18, 14))).toBeLessThan(300000);
  });
});
