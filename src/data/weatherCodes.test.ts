import { describe, expect, it } from "vitest";
import { bucketFor, describeCode, glyphFor, labelFor } from "./weatherCodes";

describe("weatherCodes", () => {
  it("maps known WMO codes to labels, glyphs, and buckets", () => {
    expect(labelFor(0)).toBe("Clear");
    expect(glyphFor(0, true)).toBe("☀️");
    expect(glyphFor(0, false)).toBe("🌙");
    expect(bucketFor(0)).toBe("clear");
    expect(bucketFor(2)).toBe("cloudy");
    expect(bucketFor(45)).toBe("fog");
    expect(bucketFor(63)).toBe("rain");
    expect(bucketFor(73)).toBe("snow");
    expect(bucketFor(95)).toBe("thunder");
  });

  it("falls back safely for unknown codes", () => {
    expect(describeCode(999)).toEqual({
      label: "—",
      dayGlyph: "🌡️",
      nightGlyph: "🌡️",
    });
    expect(bucketFor(999)).toBe("cloudy");
  });
});
