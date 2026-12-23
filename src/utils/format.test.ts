import { describe, expect, it } from "vitest";
import {
  clockTime,
  hourLabel,
  humidityNote,
  pressureLabel,
  uvLabel,
  weekdayLabel,
  windDirToCompass,
} from "./format";

describe("format helpers", () => {
  it("labels index 0 as Now and formats other hours in target timezone", () => {
    const iso = "2024-05-01T12:00:00.000Z"; // 21:00 JST (9 PM), 07:00 CDT (7 AM)
    expect(hourLabel(iso, 0, "Asia/Tokyo")).toBe("Now");
    expect(hourLabel(iso, 1, "Asia/Tokyo")).toMatch(/9\s*PM/i);
    expect(hourLabel(iso, 1, "America/Chicago")).toMatch(/7\s*AM/i);
  });

  it("labels index 0 as Today and respects timezone for weekdays", () => {
    const iso = "2024-05-01T20:00:00.000Z"; // Thu in Tokyo, Wed in Chicago
    expect(weekdayLabel(iso, 0, "Asia/Tokyo")).toBe("Today");
    expect(weekdayLabel(iso, 1, "Asia/Tokyo")).toMatch(/Thu/i);
    expect(weekdayLabel(iso, 1, "America/Chicago")).toMatch(/Wed/i);
  });

  it("formats clockTime in target timezone", () => {
    const iso = "2024-05-01T12:30:00.000Z";
    expect(clockTime(iso, "Asia/Tokyo")).toMatch(/9:30\s*PM/i);
  });

  it("classifies UV, pressure, and humidity notes", () => {
    expect(uvLabel(1)).toBe("Low");
    expect(uvLabel(4)).toBe("Moderate");
    expect(uvLabel(7)).toBe("High");
    expect(uvLabel(9)).toBe("Very High");
    expect(uvLabel(12)).toBe("Extreme");

    expect(pressureLabel(1000)).toBe("Low");
    expect(pressureLabel(1015)).toBe("Normal");
    expect(pressureLabel(1030)).toBe("High");

    expect(humidityNote(20)).toBe("Dry");
    expect(humidityNote(50)).toBe("Comfortable");
    expect(humidityNote(80)).toBe("Humid");
  });

  it("maps positive, wrapping, and negative bearings cleanly", () => {
    expect(windDirToCompass(0)).toBe("N");
    expect(windDirToCompass(45)).toBe("NE");
    expect(windDirToCompass(90)).toBe("E");
    expect(windDirToCompass(180)).toBe("S");
    expect(windDirToCompass(270)).toBe("W");
    expect(windDirToCompass(359)).toBe("N");
    expect(windDirToCompass(360)).toBe("N");
    expect(windDirToCompass(-22)).toBe("N");
    expect(windDirToCompass(-45)).toBe("NW");
    expect(windDirToCompass(-90)).toBe("W");
    expect(windDirToCompass(-405)).toBe("NW");
  });
});
