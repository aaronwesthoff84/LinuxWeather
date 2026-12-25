import { fetchWithTimeout } from "../data/fetchWithTimeout";

interface Archive {
  time: string[];
  temperature_2m_min: (number | null)[];
  temperature_2m_max: (number | null)[];
  precipitation_sum: (number | null)[];
}

function mean(values: number[]) {
  if (!values.length) throw new Error("Incomplete historical data");
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function climateSummary(data: Archive, date: string) {
  const months = Array.from({ length: 12 }, () => ({
    lows: [] as number[],
    highs: [] as number[],
    totals: [] as number[],
  }));
  const rainfall = new Map<string, number[]>();
  const highs: number[] = [],
    lows: number[] = [],
    amounts: number[] = [];
  data.time.forEach((stamp, i) => {
    const month = months[Number(stamp.slice(5, 7)) - 1]!;
    const high = data.temperature_2m_max[i];
    const low = data.temperature_2m_min[i];
    const rain = data.precipitation_sum[i];
    const sameDate = stamp.slice(5) === date.slice(5);
    if (low != null && high != null) {
      month.lows.push(low);
      month.highs.push(high);
      if (sameDate) {
        lows.push(low);
        highs.push(high);
      }
    }
    if (rain != null) {
      const key = stamp.slice(0, 7);
      if (!rainfall.has(key)) rainfall.set(key, []);
      rainfall.get(key)!.push(rain);
      if (sameDate) amounts.push(rain);
    }
  });
  for (const [key, values] of rainfall) {
    const year = Number(key.slice(0, 4));
    const month = Number(key.slice(5));
    if (values.length === new Date(Date.UTC(year, month, 0)).getUTCDate()) {
      months[month - 1]!.totals.push(values.reduce((a, b) => a + b, 0));
    }
  }
  lows.sort((a, b) => a - b);
  highs.sort((a, b) => a - b);
  return {
    high: mean(highs),
    low: mean(lows),
    rain: mean(amounts),
    lower: lows[Math.floor(lows.length * 0.1)]!,
    upper: highs[Math.ceil(highs.length * 0.9) - 1]!,
    months: months.map((m) => ({ low: mean(m.lows), high: mean(m.highs), rain: mean(m.totals) })),
  };
}

const cache = new Map<string, Promise<ReturnType<typeof climateSummary>>>();

export function loadClimate(latitude: number, longitude: number, date: string) {
  const key = [latitude, longitude, date].join("/");
  const current = cache.get(key);
  if (current) return current;
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: "auto",
    temperature_unit: "fahrenheit",
    start_date: "1970-01-01",
    end_date: `${Number(date.slice(0, 4)) - 1}-12-31`,
    daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
  });
  const request = fetchWithTimeout(`https://archive-api.open-meteo.com/v1/archive?${params}`, {
    timeoutMs: 45000,
  })
    .then(async (response) => {
      if (!response.ok) throw new Error("Historical data unavailable");
      const data: { daily: Archive } = await response.json();
      return climateSummary(data.daily, date);
    })
    .catch((error) => {
      cache.delete(key);
      throw error;
    });
  cache.set(key, request);
  return request;
}

interface HourlyArchive {
  hourly: { time: string[]; temperature_2m: (number | null)[] };
}

export function hourlyPercentiles(records: HourlyArchive[]) {
  const buckets = Array.from({ length: 24 }, () => [] as number[]);
  for (const { hourly } of records) {
    hourly.time.forEach((stamp, i) => {
      const value = hourly.temperature_2m[i];
      if (value != null && Number.isFinite(value))
        buckets[Number(stamp.slice(11, 13))]?.push(value);
    });
  }
  return buckets.map((group): [number, number] | null => {
    if (!group.length) return null;
    group.sort((a, b) => a - b);
    return [group[Math.floor(group.length * 0.1)]!, group[Math.ceil(group.length * 0.9) - 1]!];
  });
}

const hourlyCache = new Map<string, Promise<ReturnType<typeof hourlyPercentiles>>>();

// One batch of matching dates avoids downloading decades of unrelated hourly data.
export function loadHourlyClimate(latitude: number, longitude: number, date: string) {
  const key = [latitude, longitude, date].join("/");
  const cached = hourlyCache.get(key);
  if (cached) return cached;
  const dates: string[] = [];
  for (let year = 1970; year < Number(date.slice(0, 4)); year++) {
    const stamp = year + date.slice(4);
    if (new Date(stamp).toISOString().startsWith(stamp)) dates.push(stamp);
  }
  const params = new URLSearchParams({
    latitude: dates.map(() => latitude.toFixed(4)).join(","),
    longitude: dates.map(() => longitude.toFixed(4)).join(","),
    start_date: dates.join(","),
    end_date: dates.join(","),
    timezone: "auto",
    temperature_unit: "fahrenheit",
    hourly: "temperature_2m",
  });
  const result = fetchWithTimeout(`https://archive-api.open-meteo.com/v1/archive?${params}`, {
    timeoutMs: 45000,
  })
    .then(async (response) => {
      if (!response.ok) throw new Error("Hourly archive unavailable");
      return hourlyPercentiles(await response.json());
    })
    .catch((error) => {
      hourlyCache.delete(key);
      throw error;
    });
  hourlyCache.set(key, result);
  return result;
}
