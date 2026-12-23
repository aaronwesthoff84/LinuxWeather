import { displayCityName } from "../../data/types";
import { useAppStore } from "../../store/useAppStore";
import { degrees } from "../../services/unitService";
import { labelFor, glyphFor } from "../../data/weatherCodes";
import { upcomingHours } from "../../services/weatherService";
import { hourLabel } from "../../utils/format";

interface Props {
  onClose?: () => void;
  standalone?: boolean;
}

export function TrayPopup({ onClose, standalone = false }: Props) {
  const cities = useAppStore((s) => s.cities);
  const selectedId = useAppStore((s) => s.selectedId);
  const weatherByCity = useAppStore((s) => s.weatherByCity);

  const selectedCity = cities.find((c) => c.id === selectedId) ?? null;
  const entry = selectedId ? weatherByCity[selectedId] : undefined;

  const panel = (
    <div
      className={`sheet fade-in tray-sheet ${standalone ? "tray-sheet--standalone" : ""}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="tray-header">
        <span className="tray-title">Weather Glance</span>
        {onClose && (
          <button className="tray-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        )}
      </div>

      {!selectedCity && <div className="status tray-status">No city selected.</div>}
      {selectedCity && entry?.status === "loading" && (
        <div className="status tray-status">Loading {selectedCity.name}…</div>
      )}
      {selectedCity && entry?.status === "error" && (
        <div className="status tray-status">Could not load weather.</div>
      )}

      {selectedCity && entry?.status === "ready" && entry.data && (
        <div className="tray-body">
          <div className="tray-hero">
            <div className="tray-city">{displayCityName(selectedCity)}</div>
            <div className="tray-temp">{degrees(entry.data.current.temperature)}</div>
            <div className="tray-cond">{labelFor(entry.data.current.weatherCode)}</div>
            <div className="tray-hilo">
              H:{degrees(entry.data.todayHigh)} &nbsp; L:{degrees(entry.data.todayLow)}
            </div>
          </div>

          <div className="tray-hourly-box">
            <div className="tray-hourly-label">Upcoming Hours</div>
            <div className="tray-hourly-track">
              {upcomingHours(entry.data, 12).map((h, i) => (
                <div key={h.time} className="tray-hour-cell">
                  <span className="tray-hour-label">
                    {hourLabel(h.time, i, entry.data!.timezone)}
                  </span>
                  <span className="tray-hour-glyph">{glyphFor(h.weatherCode, h.isDay)}</span>
                  <span className="tray-hour-temp">{degrees(h.temperature)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (standalone) {
    return panel;
  }

  return (
    <div className="sheet-overlay tray-overlay" onClick={onClose}>
      {panel}
    </div>
  );
}
