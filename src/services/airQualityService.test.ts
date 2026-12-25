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
      timezone: "UTC",
      hourly: { time: [0, 86400], us_aqi: [51, 42] },
      current: { time: 86400, us_aqi: 42.4, pm2_5: 8.5, pm10: 14.2, ozone: 62.0,
        us_aqi_pm2_5: 42, us_aqi_pm10: 14, us_aqi_ozone: 29 },
    });
    expect(aq).not.toBeNull();
    expect(aq?.usAqi).toBe(42);
    expect(aq?.label).toBe("Good");
    expect(aq?.dominantPollutant).toBe("PM2.5");
    expect(aq?.yesterdayAqi).toBe(51);
  });

  it("returns null when us_aqi is missing", () => {
    expect(normalizeAirQuality({})).toBeNull();
  });
});
