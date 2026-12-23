import { describe, expect, it } from "vitest";
import {
  degrees,
  formatVisibility,
  unitSymbol,
  visibilityNote,
  windUnit,
} from "./unitService";

describe("unitService", () => {
  it("returns temperature and wind unit labels", () => {
    expect(unitSymbol("fahrenheit")).toBe("°F");
    expect(unitSymbol("celsius")).toBe("°C");
    expect(windUnit("fahrenheit")).toBe("mph");
    expect(windUnit("celsius")).toBe("km/h");
  });

  it("rounds degrees cleanly", () => {
    expect(degrees(72.6)).toBe("73°");
    expect(degrees(72.4)).toBe("72°");
  });

  it("formats visibility distances in miles or metric", () => {
    expect(formatVisibility(16093.44, "fahrenheit")).toBe("10 mi");
    expect(formatVisibility(8368, "fahrenheit")).toBe("5.2 mi");
    expect(formatVisibility(500, "fahrenheit")).toBe("500 m");
    expect(formatVisibility(15000, "celsius")).toBe("15 km");
    expect(formatVisibility(4500, "celsius")).toBe("4.5 km");
    expect(formatVisibility(800, "celsius")).toBe("800 m");
  });

  it("returns qualitative visibility notes", () => {
    expect(visibilityNote(500)).toMatch(/very poor/i);
    expect(visibilityNote(2500)).toMatch(/poor/i);
    expect(visibilityNote(6000)).toMatch(/moderate/i);
    expect(visibilityNote(16000)).toMatch(/clear/i);
  });
});
