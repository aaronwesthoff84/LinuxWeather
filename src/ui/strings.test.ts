import { describe, expect, it } from "vitest";
import { STRINGS, t } from "./strings";

describe("ui strings helper", () => {
  it("returns static strings by key", () => {
    expect(t("settings")).toBe(STRINGS.settings);
    expect(t("retry")).toBe("Retry");
  });

  it("interpolates named parameters", () => {
    expect(t("loadingCity", { city: "Seattle" })).toBe("Loading Seattle…");
    expect(t("settingsSavedCities", { count: 3 })).toBe("Saved Cities (3)");
    expect(t("updatedMinutesAgo", { minutes: 5 })).toBe("Updated 5 min ago");
  });

  it("leaves unknown placeholders untouched", () => {
    expect(t("loadingCity", {})).toBe("Loading {city}…");
  });
});
