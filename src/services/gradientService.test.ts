import { describe, expect, it } from "vitest";
import { sceneFor } from "./gradientService";

describe("gradientService", () => {
  it("returns day and night scenes for weather buckets", () => {
    const clearDay = sceneFor(0, true);
    const clearNight = sceneFor(0, false);
    expect(clearDay.gradient).not.toEqual(clearNight.gradient);
    expect(clearDay.particle).toBe("none");
    expect(sceneFor(63, true).particle).toBe("rain");
    expect(sceneFor(73, true).particle).toBe("snow");
    expect(sceneFor(95, false).particle).toBe("rain");
  });
});
