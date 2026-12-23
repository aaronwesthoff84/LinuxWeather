import { describe, expect, it } from "vitest";
import pkg from "../../package.json";
import { APP_VERSION, DEFAULT_SETTINGS } from "./settingsService";

describe("settingsService", () => {
  it("single-sources APP_VERSION from package.json", () => {
    expect(APP_VERSION).toBe(pkg.version);
  });

  it("provides complete default settings", () => {
    expect(DEFAULT_SETTINGS.showAlerts).toBe(true);
    expect(DEFAULT_SETTINGS.showTray).toBe(true);
    expect(DEFAULT_SETTINGS.radarLayer).toBe("precipitation");
  });
});
