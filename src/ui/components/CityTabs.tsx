import { displayCityName } from "../../data/types";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";

export function CityTabs() {
  const cities = useAppStore((s) => s.cities);
  const selectedId = useAppStore((s) => s.selectedId);
  const alertsByCity = useAppStore((s) => s.alertsByCity);
  const showAlerts = useAppStore((s) => s.settings.showAlerts);
  const selectCity = useAppStore((s) => s.selectCity);
  const removeCity = useAppStore((s) => s.removeCity);
  const restoreCity = useAppStore((s) => s.restoreCity);
  const showToast = useToastStore((s) => s.showToast);

  if (cities.length === 0) return null;

  return (
    <nav className="city-tabs" aria-label="Saved cities">
      {cities.map((c) => {
        const label = displayCityName(c);
        const hasAlert = showAlerts && (alertsByCity[c.id]?.length ?? 0) > 0;
        const active = c.id === selectedId;
        return (
          <div
            key={c.id}
            className={`city-pill city-pill-group ${active ? "active" : ""}`}
          >
            <button
              type="button"
              className="city-pill-select"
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
            <button
              type="button"
              className="city-pill-remove"
              aria-label={`Remove ${label}`}
              title={`Remove ${label}`}
              onClick={() => {
                const state = useAppStore.getState();
                const removeIdx = state.cities.findIndex(
                  (item) => item.id === c.id
                );
                const weatherSnap = state.weatherByCity[c.id];
                const alertsSnap = state.alertsByCity[c.id];
                removeCity(c.id);
                showToast({
                  message: `Removed ${label}.`,
                  tone: "info",
                  durationMs: 6000,
                  action: {
                    label: "Undo",
                    onClick: () =>
                      restoreCity(c, removeIdx, weatherSnap, alertsSnap),
                  },
                });
              }}
            >
              ×
            </button>
          </div>
        );
      })}
    </nav>
  );
}
