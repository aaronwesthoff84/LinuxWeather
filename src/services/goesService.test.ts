import { describe, expect, it } from "vitest";
import { goesTimes, goesUrl } from "./goesService";
import { estimateMotion, projectRadar } from "./radarMotion";

describe("GOES satellite projection", () => {
  it("isolates, orders and validates observation times across midnight", () => {
    const now = Date.parse("2026-12-25T00:05:00Z");
    const xml =
      '<Layer><Name>goes_longwave_imagery</Name><Dimension name="time">2026-12-25T00:00:00Z,2026-12-24T23:30:00Z,2026-12-25T00:00:00Z,invalid,2026-12-25T00:10:00Z,2026-12-24T20:00:00Z</Dimension></Layer><Layer><Dimension name="time">2026-12-25T00:05:00Z</Dimension></Layer>';
    expect(goesTimes(xml, now)).toEqual([now - 35 * 60000, now - 5 * 60000]);
    expect(goesTimes("<Layer/>", now)).toEqual([]);
  });
  it("requests a single image aligned with the viewport in Web Mercator", () => {
    const url = new URL(
      goesUrl("https://example.com/?time=123", 4, { x: 2048, y: 2048 }, { x: 256, y: 128 })
    );
    expect(
      url.searchParams
        .get("bbox")
        ?.split(",")
        .map((n) => Math.round(Number(n)))
    ).toEqual([0, -1252344, 2504689, 0]);
    expect(url.searchParams.get("width")).toBe("256");
  });
  it("tracks cold cloud tops across an opaque background", () => {
    const scan = (x: number) => {
      const data = new Uint8ClampedArray(240 * 160 * 4);
      for (let y = 0; y < 160; y++)
        for (let i = 0; i < 240; i++) {
          const tone = i >= x && i < x + 28 && y >= 60 && y < 100 ? 220 : 125;
          data.set([tone, tone, tone, 255], 4 * (y * 240 + i));
        }
      return { data, width: 240, height: 160 };
    };
    const latest = scan(96);
    const movement = estimateMotion(scan(88), latest, 12, true);
    const future = projectRadar(latest, movement, 2);
    expect(future[4 * (80 * 240 + 132)]).toBe(220);
    expect(future[4 * (80 * 240 + 100)]).toBe(125);
  });
});
