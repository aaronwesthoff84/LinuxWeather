import { describe, expect, it } from "vitest";
import {
  degrees,
  formatPrecipitation,
  formatVisibility,
  visibilityNote,
  windUnit,
} from "./unitService";

describe("unitService", () => {
  it("returns imperial wind unit label", () => {
    expect(windUnit()).toBe("mph");
  });

  it("rounds degrees cleanly", () => {
    expect(degrees(72.6)).toBe("73°");
    expect(degrees(72.4)).toBe("72°");
  });

  it("formats visibility distances in miles or feet", () => {
    expect(formatVisibility(16093.44)).toBe("10 mi");
    expect(formatVisibility(8368)).toBe("5.2 mi");
    expect(formatVisibility(500)).toBe("1640 ft");
  });

  it("converts provider millimeters only at display time", () => {
    expect(formatPrecipitation(25.4)).toBe("1 in");
    expect(formatPrecipitation(0.1)).toBe("<0.01 in");
    expect(formatPrecipitation(0)).toBe("0 in");
    expect(formatPrecipitation(25.4, "mm")).toBe("25.4 mm");
  });

  it("returns qualitative visibility notes", () => {
    expect(visibilityNote(500)).toMatch(/very poor/i);
    expect(visibilityNote(2500)).toMatch(/poor/i);
    expect(visibilityNote(6000)).toMatch(/moderate/i);
    expect(visibilityNote(16000)).toMatch(/clear/i);
  });
});
