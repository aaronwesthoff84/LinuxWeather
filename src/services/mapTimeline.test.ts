import { describe, expect, it } from "vitest";
import { START, END, STEP, closestFrame, nextOffset, radarStep } from "./mapTimeline";
import { sampleAtTime } from "./regionService";

describe("map timeline", () => {
  it("plays both endpoints and places Now at 60%", () => {
    expect(END - START).toBe(150);
    expect(-START / (END - START)).toBe(0.6);
    const offsets = [START];
    for (let i = 0; i < 150 / STEP; i++) offsets.push(nextOffset(offsets[i]!));
    expect(offsets).toContain(0);
    expect(offsets[offsets.length - 1]).toBe(60);
    expect(nextOffset(END)).toBe(-90);
  });
  it("never substitutes stale or observed images for forecasts", () => {
    const frames = [{ timestamp: -300000, forecast: false, tileUrlTemplate: "" }];
    expect(closestFrame(frames, 0, 0)).toBe(0);
    expect(closestFrame(frames, 0, -90)).toBe(-1);
    expect(closestFrame(frames, 0, 10)).toBe(-1);
    expect(
      closestFrame([...frames, { timestamp: 600000, forecast: true, tileUrlTemplate: "" }], 0, 10)
    ).toBe(1);
  });
  it("buffers scans and projections under different keys and prefers real nowcasts", () => {
    const scans = [-30, 0].map((minutes) => ({
      timestamp: minutes * 60000,
      forecast: false,
      tileUrlTemplate: "",
    }));
    const observed = radarStep(scans, 0, 0);
    const projected = radarStep(scans, 0, 60);
    expect(projected?.ratio).toBe(2);
    expect(projected?.key).not.toBe(observed?.key);
    expect(projected?.key).not.toBe(radarStep(scans, 0, 50)?.key);
    const forecast = { timestamp: 3600000, forecast: true, tileUrlTemplate: "" };
    expect(radarStep([...scans, forecast], 0, 60)?.scan).toBe(forecast);
    expect(radarStep(scans, 21 * 60000, 60)).toBeUndefined();
  });
  it("samples across midnight, interpolates vectors across north and respects coverage", () => {
    const times = [-3600000, 0];
    const data = {
      times,
      locations: [
        {
          hourly: {
            time: times,
            temperature_2m: [24, 30],
            wind_speed_10m: [10, 10],
            wind_direction_10m: [350, 10],
          },
        },
      ],
    };
    expect(sampleAtTime(data, "temperature", -1800000)[0]?.value).toBe(27);
    expect(sampleAtTime(data, "wind", -1800000)[0]?.u).toBeCloseTo(0);
    expect(sampleAtTime(data, "wind", -1800000)[0]?.v).toBeGreaterThan(9);
    expect(sampleAtTime(data, "temperature", 1)).toEqual([]);
  });
});
