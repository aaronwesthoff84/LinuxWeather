import { describe, expect, it } from "vitest";
import { aqiLabel, normalizeAirQuality } from "./airQualityService";

describe("airQualityService", () => {
  it("classifies US AQI bands accurately", () => {
    expect(aqiLabel(25)).toBe("Good");
    expect(aqiLabel(75)).toBe("Moderate");
    expect(aqiLabel(125)).toBe("Sensitive");
    expect(aqiLabel(175)).toBe("Unhealthy");
    expect(aqiLabel(250)).toBe("Very Unhealthy");
    expect(aqiLabel(350)).toBe("Hazardous");
  });

  it("normalizes payload and selects dominant pollutant", () => {
    const aq = normalizeAirQuality({
      current: { us_aqi: 42.4, pm2_5: 8.5, pm10: 14.2, ozone: 62.0 },
    });
    expect(aq).not.toBeNull();
    expect(aq?.usAqi).toBe(42);
    expect(aq?.label).toBe("Good");
    expect(aq?.dominantPollutant).toBe("O₃");
  });

  it("returns null when us_aqi is missing", () => {
    expect(normalizeAirQuality({})).toBeNull();
  });
});
