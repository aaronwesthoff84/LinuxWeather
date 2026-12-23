import { displayCityName } from "../../data/types";
import { useAppStore } from "../../store/useAppStore";

export function CityTabs() {
  const cities = useAppStore((s) => s.cities);
  const selectedId = useAppStore((s) => s.selectedId);
  const alertsByCity = useAppStore((s) => s.alertsByCity);
  const showAlerts = useAppStore((s) => s.settings.showAlerts);
  const selectCity = useAppStore((s) => s.selectCity);

  if (cities.length <= 1) return null;

  return (
    <nav className="city-tabs" aria-label="Saved cities">
      {cities.map((c) => {
        const label = displayCityName(c);
        const hasAlert = showAlerts && (alertsByCity[c.id]?.length ?? 0) > 0;
        const active = c.id === selectedId;
        return (
          <button
            key={c.id}
            type="button"
            className={`city-pill ${active ? "active" : ""}`}
            aria-current={active ? "true" : undefined}
            title={label}
            onClick={() => selectCity(c.id)}
          >
            {c.favorite && (
              <span className="city-pill-star" aria-label="Favorite">
                ★
              </span>
            )}
            <span>{label}</span>
            {hasAlert && (
              <span className="city-pill-alert" aria-label="Active alert" />
            )}
          </button>
        );
      })}
    </nav>
  );
}
