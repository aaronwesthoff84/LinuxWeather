// ── DATA-ACCESS LAYER: raw API shapes + normalized domain model ──

/** Raw Open-Meteo geocoding result. */
export interface RawGeocodeResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  timezone?: string;
}

export interface RawGeocodeResponse {
  results?: RawGeocodeResult[];
}

/** Raw Open-Meteo forecast response (only fields we request). */
export interface RawForecastResponse {
  timezone: string;
  utc_offset_seconds?: number;
  current: {
    time: string | number;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: 0 | 1;
    precipitation: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m?: number;
    cloud_cover?: number;
    surface_pressure: number;
  };
  hourly: {
    time: (string | number)[];
    temperature_2m: number[];
    weather_code: number[];
    is_day: (0 | 1)[];
    precipitation_probability: number[];
    precipitation?: number[];
    apparent_temperature: number[];
    relative_humidity_2m: (number | null)[];
    wind_speed_10m: number[];
    wind_direction_10m: number[];
    wind_gusts_10m?: number[];
    visibility?: number[];
    cloud_cover?: number[];
    dew_point_2m?: number[];
    uv_index?: number[];
    surface_pressure?: number[];
    snowfall?: number[];
  };
  minutely_15?: {
    time: (string | number)[];
    precipitation_probability?: number[];
    precipitation?: number[];
  };
  daily: {
    time: (string | number)[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    sunrise: (string | number)[];
    sunset: (string | number)[];
    uv_index_max: number[];
    uv_index_clear_sky_max?: number[];
    precipitation_probability_max: number[];
    precipitation_sum?: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max?: number[];
  };
}

/** A place the user can track. */
export interface City {
  id: string;
  name: string;
  customName?: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
  isCurrent?: boolean;
  favorite?: boolean;
}

export function displayCityName(city: City): string {
  const custom = city.customName?.trim();
  return custom && custom.length > 0 ? custom : city.name;
}

export interface CurrentConditions {
  time: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  isDay: boolean;
  precipitation: number;
  weatherCode: number;
  windSpeed: number;
  windDirection: number;
  windGusts?: number;
  visibility?: number; // metres
  cloudCover?: number; // %
  dewPoint?: number;
  pressure: number;
}

export interface HourlyPoint {
  time: string;
  temperature: number;
  weatherCode: number;
  isDay: boolean;
  precipProbability: number;
  apparentTemperature: number;
  humidity: number | null;
  windSpeed: number;
  windDirection: number;
  windGusts?: number;
  visibility?: number; // metres
  cloudCover?: number; // %
  dewPoint?: number;
  uvIndex?: number;
  pressure?: number;
  precipitation?: number; // mm in the preceding hour
  snowfall?: number; // cm
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  uvIndexClearSkyMax?: number;
  precipProbabilityMax: number;
  precipitationTotal?: number; // mm
  windMax: number;
  windGustsMax?: number;
}

export interface MinutelyPoint {
  time: string;
  precipProbability: number;
  precipitation: number;
}

/** Fully normalized payload consumed by the UI layer. */
export interface NormalizedWeather {
  timezone: string;
  current: CurrentConditions;
  hourly: HourlyPoint[];
  minutely15?: MinutelyPoint[];
  yesterday?: DailyPoint;
  daily: DailyPoint[];
  todayHigh: number;
  todayLow: number;
}
