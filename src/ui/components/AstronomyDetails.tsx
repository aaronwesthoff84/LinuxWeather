import { localClock } from "../../services/astronomyService";
import { getMoonPosition, getMoonTimes, getTimes } from "suncalc";
import type { City } from "../../data/types";
import { clockTime } from "../../utils/format";

interface Props {
  city: City;
  time: string;
  timezone: string;
}

export function MoonFacts({ city, time, timezone }: Props) {
  const now = new Date(time);
  const offset = Math.round((localClock(timezone)(now) - now.getTime()) / 60000);
  const moon = getMoonTimes(now, city.latitude, city.longitude, offset);
  const miles = getMoonPosition(now, city.latitude, city.longitude).distance / 1.609344;
  const show = (event?: Date) => (event ? clockTime(event.toISOString(), timezone) : "None today");
  return (
    <>
      <div className="ios-table-row">
        <span>Moonset</span>
        <span>{show(moon.set)}</span>
      </div>
      <div className="ios-table-row">
        <span>Moonrise</span>
        <span>{show(moon.rise)}</span>
      </div>
      <div className="ios-table-row">
        <span>Distance</span>
        <span>{Math.round(miles).toLocaleString()} mi</span>
      </div>
    </>
  );
}

export function SunriseAverages({ city, time, timezone }: Props) {
  const local = localClock(timezone);
  const year = new Date(local(new Date(time))).getUTCFullYear();
  const averageTime = (minutes: number) =>
    clockTime(new Date(Math.round(minutes) * 60000).toISOString(), "UTC");
  const months = Array.from({ length: 12 }, (_, month) => {
    let longest = 0,
      longestDate = 0;
    const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    let rise = 0,
      set = 0,
      pairs = 0;
    for (let day = 1; day <= count; day++) {
      const midnight = Date.UTC(year, month, day);
      const noon = midnight + 43200000;
      const offset = (local(new Date(noon)) - noon) / 60000;
      const solar = getTimes(
        new Date(noon - offset * 60000),
        city.latitude,
        city.longitude,
        0,
        offset
      );
      const daylight = solar.alwaysUp
        ? 86400000
        : solar.sunrise && solar.sunset
          ? solar.sunset.getTime() - solar.sunrise.getTime()
          : 0;
      if (daylight > longest) {
        longest = daylight;
        longestDate = midnight;
      }
      if (!solar.sunrise || !solar.sunset) continue;
      rise += (local(solar.sunrise) - midnight) / 60000;
      set += (local(solar.sunset) - midnight) / 60000;
      pairs++;
    }
    return {
      label: new Date(Date.UTC(year, month, 1)).toLocaleString(undefined, {
        month: "short",
        timeZone: "UTC",
      }),
      longest,
      longestDate,
      rise: pairs ? rise / pairs : 0,
      set: pairs ? set / pairs : 0,
      pairs,
    };
  });
  const { longest, longestDate } = months.reduce((best, m) =>
    m.longest > best.longest ? m : best
  );
  return (
    <section className="daily-summary">
      <h3>Sunrise and Sunset Averages</h3>
      <div className="ios-modal-card">
        {longest > 0 && (
          <div>
            Longest daylight · {Math.floor(Math.round(longest / 60000) / 60)}h{" "}
            {Math.round(longest / 60000) % 60}m on{" "}
            {new Date(longestDate).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              timeZone: "UTC",
            })}
          </div>
        )}
        <div className="ios-modal-sub">Local times for {year} on days with both events</div>
        {months.map((m) => (
          <div key={m.label} className="sun-month">
            <span>{m.label}</span>
            {m.pairs ? (
              <>
                <span>{averageTime(m.rise)}</span>
                <div className="range-track">
                  <div
                    className="range-fill"
                    style={{
                      left: `${m.rise / 14.4}%`,
                      width: `${Math.max(0, m.set - m.rise) / 14.4}%`,
                    }}
                  />
                </div>
                <span>{averageTime(m.set)}</span>
              </>
            ) : (
              <span>—</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
