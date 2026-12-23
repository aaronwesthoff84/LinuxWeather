import { afterEach, describe, expect, it, vi } from "vitest";
import * as rainViewerClient from "../data/rainViewerClient";
import { getRadarBundle, getSatelliteBundle } from "./radarService";

describe("radarService", () => {
  afterEach(() => vi.restoreAllMocks());

  it("combines and sorts past + nowcast frames with defaultIndex at latest past", async () => {
    vi.spyOn(rainViewerClient, "fetchRadarManifest").mockResolvedValue({
      version: "2.0",
      generated: 1000,
      host: "https://tilecache.rainviewer.com",
      radar: {
        past: [
          { time: 200, path: "/v2/radar/200" },
          { time: 100, path: "/v2/radar/100" },
        ],
        nowcast: [{ time: 300, path: "/v2/radar/300" }],
      },
    });

    const bundle = await getRadarBundle({ size: 256, color: 2 });
    expect(bundle.frames.map((f) => f.timestamp)).toEqual([
      100_000, 200_000, 300_000,
    ]);
    expect(bundle.frames[2]?.forecast).toBe(true);
    expect(bundle.defaultIndex).toBe(1);
    expect(bundle.frames[0]?.tileUrlTemplate).toContain("/256/{z}/{x}/{y}/2/1_1.png");
  });

  it("throws when satellite infrared frames are unavailable", async () => {
    vi.spyOn(rainViewerClient, "fetchRadarManifest").mockResolvedValue({
      version: "2.0",
      generated: 1000,
      host: "https://tilecache.rainviewer.com",
      radar: { past: [], nowcast: [] },
    });

    await expect(getSatelliteBundle()).rejects.toThrow(/unavailable/i);
  });
});
