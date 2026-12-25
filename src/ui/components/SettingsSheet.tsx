// ── UI LAYER: Settings sheet (iOS-style modal page) ──

import { useEffect, useId, useRef, useState } from "react";
import { displayCityName } from "../../data/types";
import { glyphFor } from "../../data/weatherCodes";
import { degrees } from "../../services/unitService";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";
import {
  APP_VERSION,
  REFRESH_OPTIONS,
} from "../../services/settingsService";
import { t } from "../strings";

interface Props {
  onClose: () => void;
}

export function SettingsSheet({ onClose }: Props) {
  const settings = useAppStore((s) => s.settings);
  const cities = useAppStore((s) => s.cities);
  const weatherByCity = useAppStore((s) => s.weatherByCity);
  const alertsByCity = useAppStore((s) => s.alertsByCity);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const addCity = useAppStore((s) => s.addCity);
  const selectCity = useAppStore((s) => s.selectCity);
  const renameCity = useAppStore((s) => s.renameCity);
  const toggleFavoriteCity = useAppStore((s) => s.toggleFavoriteCity);
  const moveCity = useAppStore((s) => s.moveCity);
  const removeCity = useAppStore((s) => s.removeCity);
  const restoreCity = useAppStore((s) => s.restoreCity);
  const resetAll = useAppStore((s) => s.resetAll);
  const showToast = useToastStore((s) => s.showToast);

  const [confirmingReset, setConfirmingReset] = useState(false);
  const [editingCityId, setEditingCityId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [coordName, setCoordName] = useState("");
  const [coordLat, setCoordLat] = useState("");
  const [coordLon, setCoordLon] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div
        className="sheet settings-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="settings-header">
          <span className="settings-title">{t("settings")}</span>
          <button className="settings-done" onClick={onClose}>
            {t("done")}
          </button>
        </div>

        <div className="settings-scroll">
          {/* ── Display ──────────────────────────────────── */}
          <Section title={t("settingsDisplay")}>
            <ToggleRow
              label={t("settingsShowRadar")}
              hint={t("settingsShowRadarHint")}
              checked={settings.showRadar}
              onChange={(v) => updateSettings({ showRadar: v })}
            />
            <ToggleRow
              label={t("settingsShowAlerts")}
              hint={t("settingsShowAlertsHint")}
              checked={settings.showAlerts}
              onChange={(v) => updateSettings({ showAlerts: v })}
            />
            <ToggleRow
              label={t("settingsDesktopNotifications")}
              hint={t("settingsDesktopNotificationsHint")}
              checked={settings.enableNotifications}
              onChange={(v) => updateSettings({ enableNotifications: v })}
            />
            <ToggleRow
              label={t("settingsShowTray")}
              hint={t("settingsShowTrayHint")}
              checked={settings.showTray}
              onChange={(v) => updateSettings({ showTray: v })}
            />
            <ToggleRow
              label={t("settingsReducedMotion")}
              hint={t("settingsReducedMotionHint")}
              checked={settings.reducedMotion}
              onChange={(v) => updateSettings({ reducedMotion: v })}
            />
          </Section>

          {/* ── Data ─────────────────────────────────────── */}
          <Section title={t("settingsData")}>
            <Row label={t("settingsAutoRefresh")} stackOnSmall>
              <Segmented
                ariaLabel="Auto-refresh interval"
                value={String(settings.autoRefreshMinutes)}
                options={REFRESH_OPTIONS.map((o) => ({
                  value: String(o.value),
                  label: o.value === 0 ? "Off" : o.value === 60 ? "1h" : `${o.value}m`,
                }))}
                onChange={(v) =>
                  updateSettings({
                    autoRefreshMinutes: Number(v),
                  })
                }
              />
            </Row>
            <ToggleRow
              label={t("settingsAutoDetect")}
              hint={t("settingsAutoDetectHint")}
              checked={settings.autoDetectOnFirstLaunch}
              onChange={(v) =>
                updateSettings({ autoDetectOnFirstLaunch: v })
              }
            />
          </Section>

          {/* ── Cities ───────────────────────────────────── */}
          <Section title={t("settingsSavedCities", { count: cities.length })}>
            {cities.length === 0 && (
              <div className="settings-empty">{t("settingsNoCities")}</div>
            )}
            {cities.map((c, idx) => {
              const hasAlerts = (alertsByCity[c.id]?.length ?? 0) > 0;
              const weatherEntry = weatherByCity[c.id];
              const tempData = weatherEntry?.data;
              const label = displayCityName(c);
              const isEditing = editingCityId === c.id;
              return (
                <div className="settings-city settings-city--manager" key={c.id}>
                  <div
                    className="settings-city-main"
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (isEditing) return;
                      selectCity(c.id);
                      onClose();
                    }}
                    onKeyDown={(e) => {
                      if (isEditing) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectCity(c.id);
                        onClose();
                      }
                    }}
                  >
                    {isEditing ? (
                      <form
                        className="city-rename-form"
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={(e) => {
                          e.preventDefault();
                          renameCity(c.id, editDraft);
                          setEditingCityId(null);
                        }}
                      >
                        <input
                          className="settings-input city-rename-input"
                          autoFocus
                          value={editDraft}
                          placeholder={c.name}
                          onChange={(e) => setEditDraft(e.target.value)}
                          onBlur={() => {
                            renameCity(c.id, editDraft);
                            setEditingCityId(null);
                          }}
                        />
                      </form>
                    ) : (
                      <>
                        <div className="settings-city-name">
                          <span>{label}</span>
                          {c.isCurrent && (
                            <span className="settings-badge">Current</span>
                          )}
                          {hasAlerts && settings.showAlerts && (
                            <span className="city-badge-alert">Alert</span>
                          )}
                          {tempData && (
                            <span className="settings-city-temp">
                              {glyphFor(
                                tempData.current.weatherCode,
                                tempData.current.isDay
                              )}{" "}
                              {degrees(tempData.current.temperature)}
                            </span>
                          )}
                        </div>
                        <div className="settings-city-sub">
                          {[c.customName ? c.name : "", c.region, c.country]
                            .filter(Boolean)
                            .join(", ")}
                        </div>
                      </>
                    )}
                  </div>
                  <div className="settings-city-actions">
                    <button
                      type="button"
                      className={`city-action-btn ${c.favorite ? "active" : ""}`}
                      aria-label={c.favorite ? `Unpin ${label}` : `Pin ${label}`}
                      title={c.favorite ? "Unpin favorite" : "Pin favorite"}
                      onClick={() => toggleFavoriteCity(c.id)}
                    >
                      {c.favorite ? "★" : "☆"}
                    </button>
                    <button
                      type="button"
                      className="city-action-btn"
                      aria-label={`Rename ${label}`}
                      title="Rename"
                      onClick={() => {
                        setEditingCityId(c.id);
                        setEditDraft(c.customName ?? c.name);
                      }}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      className="city-action-btn"
                      aria-label={`Move ${label} up`}
                      disabled={idx === 0}
                      onClick={() => moveCity(c.id, "up")}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="city-action-btn"
                      aria-label={`Move ${label} down`}
                      disabled={idx === cities.length - 1}
                      onClick={() => moveCity(c.id, "down")}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="settings-remove"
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
                            label: t("settingsUndo"),
                            onClick: () =>
                              restoreCity(c, removeIdx, weatherSnap, alertsSnap),
                          },
                        });
                      }}
                      aria-label={`Remove ${label}`}
                    >
                      {t("settingsRemove")}
                    </button>
                  </div>
                </div>
              );
            })}
            <form
              className="coord-add-form"
              onSubmit={(e) => {
                e.preventDefault();
                const lat = Number.parseFloat(coordLat);
                const lon = Number.parseFloat(coordLon);
                if (
                  !Number.isFinite(lat) ||
                  !Number.isFinite(lon) ||
                  lat < -90 ||
                  lat > 90 ||
                  lon < -180 ||
                  lon > 180
                ) {
                  showToast({
                    message: "Enter valid latitude (-90..90) and longitude (-180..180).",
                    tone: "error",
                  });
                  return;
                }
                const name = coordName.trim() || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
                addCity({
                  id: `coord-${lat.toFixed(3)}-${lon.toFixed(3)}`,
                  name,
                  latitude: lat,
                  longitude: lon,
                });
                setCoordName("");
                setCoordLat("");
                setCoordLon("");
                onClose();
              }}
            >
              <div className="coord-add-title">{t("settingsAddByCoords")}</div>
              <div className="coord-add-row">
                <input
                  className="settings-input"
                  placeholder="Label"
                  value={coordName}
                  onChange={(e) => setCoordName(e.target.value)}
                />
                <input
                  className="settings-input"
                  placeholder="Lat"
                  value={coordLat}
                  onChange={(e) => setCoordLat(e.target.value)}
                />
                <input
                  className="settings-input"
                  placeholder="Lon"
                  value={coordLon}
                  onChange={(e) => setCoordLon(e.target.value)}
                />
                <button type="submit" className="btn-retry coord-add-btn">
                  Add
                </button>
              </div>
            </form>
          </Section>

          {/* ── About ────────────────────────────────────── */}
          <Section title={t("settingsAbout")}>
            <Row label="Version">
              <span className="settings-value">{APP_VERSION}</span>
            </Row>
            <Row label="Forecast Data">
              <a
                className="settings-link"
                href="https://open-meteo.com"
                target="_blank"
                rel="noreferrer"
              >
                Open-Meteo
              </a>
            </Row>
            <Row label="Radar Data">
              <a
                className="settings-link"
                href="https://rainviewer.com"
                target="_blank"
                rel="noreferrer"
              >
                RainViewer
              </a>
            </Row>
            <Row label="Map Tiles">
              <a
                className="settings-link"
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                OpenStreetMap
              </a>
            </Row>
            <Row label="Weather Alerts">
              <a
                className="settings-link"
                href="https://www.weather.gov"
                target="_blank"
                rel="noreferrer"
              >
                NOAA / NWS
              </a>
            </Row>
            <Row label="Source">
              <a
                className="settings-link"
                href="https://github.com/aaronwesthoff84/LinuxWeather"
                target="_blank"
                rel="noreferrer"
              >
                GitHub
              </a>
            </Row>
          </Section>

          {/* ── Reset ────────────────────────────────────── */}
          <Section title={t("settingsReset")}>
            {!confirmingReset && (
              <button
                className="settings-danger"
                onClick={() => setConfirmingReset(true)}
              >
                {t("settingsClearAll")}
              </button>
            )}
            {confirmingReset && (
              <div className="settings-confirm">
                <div className="settings-confirm-text">
                  {t("settingsConfirmReset")}
                </div>
                <div className="settings-confirm-buttons">
                  <button
                    className="settings-cancel"
                    onClick={() => setConfirmingReset(false)}
                  >
                    {t("settingsCancel")}
                  </button>
                  <button
                    className="settings-danger"
                    onClick={() => {
                      resetAll();
                      setConfirmingReset(false);
                      onClose();
                    }}
                  >
                    {t("settingsReset")}
                  </button>
                </div>
              </div>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Small presentational primitives used only by this sheet.
// ─────────────────────────────────────────────────────────────────────────

interface SectionProps {
  title: string;
  hint?: string;
  children: React.ReactNode;
}

function Section({ title, hint, children }: SectionProps) {
  return (
    <div className="settings-section">
      <div className="settings-section-title">{title}</div>
      <div className="settings-section-body">{children}</div>
      {hint && <div className="settings-section-hint">{hint}</div>}
    </div>
  );
}

interface RowProps {
  label: string;
  children: React.ReactNode;
  stackOnSmall?: boolean;
}

function Row({ label, children, stackOnSmall }: RowProps) {
  return (
    <div className={`settings-row ${stackOnSmall ? "stack" : ""}`}>
      <span className="settings-label">{label}</span>
      <span className="settings-control">{children}</span>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

function ToggleRow({ label, hint, checked, onChange }: ToggleRowProps) {
  const hintId = useId();
  return (
    <div className="settings-row settings-toggle-row">
      <div className="settings-toggle-text">
        <span className="settings-label">{label}</span>
        {hint && (
          <span id={hintId} className="settings-hint">
            {hint}
          </span>
        )}
      </div>
      <button
        type="button"
        className={`settings-switch ${checked ? "on" : ""}`}
        role="switch"
        aria-label={label}
        aria-checked={checked}
        aria-describedby={hint ? hintId : undefined}
        onClick={() => onChange(!checked)}
      >
        <span className="settings-switch-knob" />
      </button>
    </div>
  );
}

interface SegmentedProps {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  ariaLabel?: string;
}

function Segmented({ value, options, onChange, ariaLabel }: SegmentedProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (options.length === 0) return;
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      next = (idx + 1) % options.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      next = (idx - 1 + options.length) % options.length;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = options.length - 1;
    }
    const target = next >= 0 ? options[next] : undefined;
    if (target) {
      e.preventDefault();
      onChange(target.value);
      refs.current[next]?.focus();
    }
  };

  return (
    <div className="settings-segmented" role="radiogroup" aria-label={ariaLabel}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={i === activeIdx ? 0 : -1}
          className={`settings-segment ${value === o.value ? "active" : ""}`}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => handleKeyDown(e, i)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
