import { afterEach, describe, expect, it, vi } from "vitest";
import * as geolocationClient from "../data/geolocationClient";
import * as openMeteoClient from "../data/openMeteoClient";
import { detectCurrentCity, searchCities } from "./locationService";

describe("locationService", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns empty array for short queries without hitting API", async () => {
    const spy = vi.spyOn(openMeteoClient, "searchPlaces");
    expect(await searchCities("a")).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it("handles missing results key in geocode response", async () => {
    vi.spyOn(openMeteoClient, "searchPlaces").mockResolvedValue({});
    expect(await searchCities("Nowhere")).toEqual([]);
  });

  it("uses reverseGeocode for the real city name when geolocation omits name", async () => {
    vi.spyOn(geolocationClient, "detectLocation").mockResolvedValue({
      latitude: 36.37285,
      longitude: -94.20882,
    });
    const revSpy = vi
      .spyOn(geolocationClient, "reverseGeocode")
      .mockResolvedValue({
        name: "Bentonville",
        region: "Arkansas",
        country: "United States of America",
      });
    const tzSpy = vi.spyOn(openMeteoClient, "fetchTimezone");

    const city = await detectCurrentCity();
    expect(revSpy).toHaveBeenCalledOnce();
    expect(tzSpy).not.toHaveBeenCalled();
    expect(city.name).toBe("Bentonville");
    expect(city.region).toBe("Arkansas");
  });

  it("falls back to fetchTimezone when reverseGeocode fails", async () => {
    vi.spyOn(geolocationClient, "detectLocation").mockResolvedValue({
      latitude: 41.88,
      longitude: -87.63,
    });
    vi.spyOn(geolocationClient, "reverseGeocode").mockRejectedValue(
      new Error("offline")
    );
    const tzSpy = vi
      .spyOn(openMeteoClient, "fetchTimezone")
      .mockResolvedValue("America/New_York");

    const city = await detectCurrentCity();
    expect(tzSpy).toHaveBeenCalledOnce();
    expect(city.name).toBe("New York");
  });
});
