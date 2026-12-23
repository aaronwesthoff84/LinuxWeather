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

  it("uses lightweight fetchTimezone when geolocation has no city name", async () => {
    vi.spyOn(geolocationClient, "detectLocation").mockResolvedValue({
      latitude: 41.88,
      longitude: -87.63,
    });
    const tzSpy = vi
      .spyOn(openMeteoClient, "fetchTimezone")
      .mockResolvedValue("America/New_York");

    const city = await detectCurrentCity();
    expect(tzSpy).toHaveBeenCalledOnce();
    expect(city.name).toBe("New York");
  });
});
