import { describe, expect, it } from "vitest";
import { formatDayLength, goldenHourText, moonPhase } from "./astronomyService";

describe("astronomyService", () => {
  it("formats day length accurately", () => {
    expect(
      formatDayLength("2024-06-21T10:15:00.000Z", "2024-06-22T01:30:00.000Z")
    ).toBe("15h 15m");
    expect(formatDayLength("invalid", "invalid")).toBe("—");
  });

  it("computes golden hour one hour before sunset", () => {
    expect(goldenHourText("2024-05-01T23:00:00.000Z", "UTC")).toMatch(
      /Golden hr 10:00\s*PM/i
    );
  });

  it("identifies new moon and full moon phases", () => {
    const newMoon = moonPhase(new Date(Date.UTC(2000, 0, 6, 18, 14, 0)));
    expect(newMoon.name).toBe("New Moon");
    expect(newMoon.illumination).toBe(0);

    const fullMoon = moonPhase(
      new Date(Date.UTC(2000, 0, 6, 18, 14, 0) + 14.765 * 86_400_000)
    );
    expect(fullMoon.name).toBe("Full Moon");
    expect(fullMoon.illumination).toBeGreaterThanOrEqual(99);
  });
});
