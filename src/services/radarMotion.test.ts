import { historyMotion, historyTexture } from "./radarHistory";
import { describe, it, expect } from "vitest";
import {
  coversRadarView,
  radarSourceZoom,
  estimateMotion,
  projectRadar,
  recentScans,
} from "./radarMotion";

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
    const texture = historyTexture(raster(236), latest, 12)!;
    // Both ends encode an eight-pixel horizontal shift, with no vertical motion.
    const cell = (4 * texture.cols + 15) * 4;
    for (const component of [cell, cell + 2]) {
      // Patch matching blends neighboring estimates, so allow subpixel error.
      expect((texture.pixels[component]! - 128) / 8).toBeCloseTo(8, 0);
      expect(texture.pixels[component + 1]).toBe(128);
    }
    expect(historyTexture(latest, latest, 12)).toBeUndefined();
    const between = historyMotion(raster(236), latest, 12);
    const midpoint = between!(0.5);
    // At halfway the echo should have moved four pixels, without ghosts at the edges.
    expect(midpoint[(72 * 320 + 238) * 4 + 3]).toBe(0);
    expect(midpoint[(72 * 320 + 241) * 4 + 3]).toBe(230);
    expect(midpoint[(72 * 320 + 257) * 4 + 3]).toBe(0);
    expect(historyMotion(latest, latest, 12)).toBeUndefined();
    const projected = projectRadar(latest, vectors, 2);
    const pixel = (x: number) =>
      Array.from(projected.slice((72 * 320 + x) * 4, (72 * 320 + x + 1) * 4));
    expect(pixel(268)).toEqual([251, 201, 41, 230]);
    expect(pixel(248)).toEqual([0, 0, 0, 0]);
  });
});

describe("radar projection cache", () => {
  it("keeps native detail on a full HD screen and caps giant canvases", () => {
    expect(radarSourceZoom(7, 1920, 1080)).toBe(7);
    expect(radarSourceZoom(7, 3840, 2160)).toBe(6);
  });
  it("reuses a scan only while it covers the viewport at the requested resolution", () => {
    const size = { x: 1392, y: 992 },
      center = { x: 696, y: 496 };
    for (let z = 7; z <= 11; z++) expect(coversRadarView(7, z, 1200, 800, center, size)).toBe(true);
    expect(coversRadarView(7, 6, 1200, 800, center, size)).toBe(false);
    expect(coversRadarView(7, 7, 1200, 800, { x: 800, y: 496 }, size)).toBe(false);
    expect(coversRadarView(6, 7, 1200, 800, center, size)).toBe(false);
  });
});
