import { describe, it, expect } from "vitest";
import { estimateMotion, projectRadar, recentScans } from "./radarMotion";

describe("projected radar", () => {
  it("selects two fresh observations and rejects stale or forecast data", () => {
    const frames = [-40, -10, 0].map((min) => ({
      timestamp: min * 60000,
      forecast: min === 0,
      tileUrlTemplate: "",
    }));
    expect(recentScans(frames, 0)).toEqual({ previous: frames[0], latest: frames[1] });
    expect(recentScans(frames, 11 * 60000)).toBeUndefined();
    expect(recentScans(frames.slice(1), 0)).toBeUndefined();
  });
  it("tracks a moving echo across a tile boundary without changing its color", () => {
    const raster = (x: number) => {
      const data = new Uint8ClampedArray(320 * 160 * 4);
      for (let j = 60; j < 88; j++)
        for (let i = x; i < x + 16; i++) data.set([251, 201, 41, 230], (j * 320 + i) * 4);
      return { data, width: 320, height: 160 };
    };
    const latest = raster(244);
    const vectors = estimateMotion(raster(236), latest, 12);
    expect(vectors.length).toBeGreaterThan(0);
    const projected = projectRadar(latest, vectors, 2);
    const pixel = (x: number) =>
      Array.from(projected.slice((72 * 320 + x) * 4, (72 * 320 + x + 1) * 4));
    expect(pixel(268)).toEqual([251, 201, 41, 230]);
    expect(pixel(248)).toEqual([0, 0, 0, 0]);
  });
});
