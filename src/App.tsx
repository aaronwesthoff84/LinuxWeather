import { useEffect, useState, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useAppStore } from "./store/useAppStore";
import { detectCurrentCity } from "./services/locationService";
import { sceneFor } from "./services/gradientService";
import { degrees } from "./services/unitService";
import { labelFor } from "./data/weatherCodes";
import { HeroHeader } from "./ui/components/HeroHeader";
import { HourlyStrip } from "./ui/components/HourlyStrip";
import { DailyForecast } from "./ui/components/DailyForecast";
import { DetailGrid } from "./ui/components/DetailGrid";
import { CitySearch } from "./ui/components/CitySearch";
import { CityTabs } from "./ui/components/CityTabs";
import { RadarMap } from "./ui/components/RadarMap";
import { SettingsSheet } from "./ui/components/SettingsSheet";
import { AnimatedBackground } from "./ui/components/AnimatedBackground";
import { AlertBanner } from "./ui/components/AlertBanner";
import { TrayPopup } from "./ui/components/TrayPopup";
import { ErrorBoundary } from "./ui/components/ErrorBoundary";
import { ToastContainer } from "./ui/components/ToastContainer";
import { useToastStore } from "./store/useToastStore";
import { SkeletonDashboard } from "./ui/components/SkeletonDashboard";
import { Icon } from "./ui/components/Icon";

// Declare global properties on window for Tauri tray callbacks
declare global {
  interface Window {
    __TRAY_REFRESH?: () => void;
    __TRAY_SETTINGS?: () => void;
    __TRAY_TOGGLE_POPUP?: () => void;
  }
}

export default function App() {
  const cities = useAppStore((s) => s.cities);
  const selectedId = useAppStore((s) => s.selectedId);
  const settings = useAppStore((s) => s.settings);
  const hasOnboarded = useAppStore((s) => s.hasOnboarded);
  const weatherByCity = useAppStore((s) => s.weatherByCity);
  const airQualityByCity = useAppStore((s) => s.airQualityByCity);
  const loadWeather = useAppStore((s) => s.loadWeather);
  const refreshAll = useAppStore((s) => s.refreshAll);
  const flushPendingRetries = useAppStore((s) => s.flushPendingRetries);
  const addCity = useAppStore((s) => s.addCity);
  const markOnboarded = useAppStore((s) => s.markOnboarded);

  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [trayPopupOpen, setTrayPopupOpen] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [onboardingMessage, setOnboardingMessage] = useState<string | null>(null);
  const [isWideScreen, setIsWideScreen] = useState(false);
  const onboardingRan = useRef(false);

  const selectedCity = cities.find((c) => c.id === selectedId) ?? null;
  const entry = selectedId ? weatherByCity[selectedId] : undefined;
  const airQuality = selectedId ? airQualityByCity[selectedId] : undefined;

  useEffect(() => {
    const handleResize = () => setIsWideScreen(window.innerWidth >= 1100);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Setup Tauri Tray global callbacks
  useEffect(() => {
    window.__TRAY_REFRESH = () => {
      void refreshAll(true);
    };
    window.__TRAY_SETTINGS = () => {
      setSettingsOpen(true);
    };
    window.__TRAY_TOGGLE_POPUP = () => {
      setTrayPopupOpen((prev) => !prev);
    };
    return () => {
      delete window.__TRAY_REFRESH;
      delete window.__TRAY_SETTINGS;
      delete window.__TRAY_TOGGLE_POPUP;
    };
  }, [refreshAll]);

  // Sync tray icon visibility when showTray changes
  useEffect(() => {
    try {
      void invoke("set_tray_visible", { visible: settings.showTray }).catch(() => {});
    } catch (_) {
      // Not running in Tauri context, ignore
    }
  }, [settings.showTray]);

  // Update Tray tooltip and menu item dynamically when weather or city changes
  useEffect(() => {
    if (settings.showTray && entry?.status === "ready" && entry.data) {
      try {
        const tempStr = degrees(entry.data.current.temperature);
        const condition = labelFor(entry.data.current.weatherCode);
        void invoke("update_tray_weather", { tempStr, condition }).catch(() => {});
      } catch (_) {
        // Not running in Tauri context, ignore
      }
    }
  }, [entry?.status, entry?.data, settings.showTray, selectedCity?.id]);

  useEffect(() => {
    if (onboardingRan.current) return;
    onboardingRan.current = true;
    if (hasOnboarded || cities.length > 0) return;
    if (!settings.autoDetectOnFirstLaunch) {
      markOnboarded();
      return;
    }
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setDetecting(true);
      try {
        const city = await detectCurrentCity();
        if (!cancelled) addCity(city);
      } catch (_e) {
        if (!cancelled) {
          setOnboardingMessage("Couldn't detect your location automatically. Tap ＋ Add to choose a city.");
        }
      } finally {
        if (!cancelled) {
          setDetecting(false);
          markOnboarded();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [addCity, cities.length, hasOnboarded, markOnboarded, settings.autoDetectOnFirstLaunch]);

  useEffect(() => {
    if (selectedId && !weatherByCity[selectedId]) {
      void loadWeather(selectedId);
    }
  }, [selectedId, weatherByCity, loadWeather]);

  useEffect(() => {
    const handleOnline = () => {
      void flushPendingRetries();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [flushPendingRetries]);

  useEffect(() => {
    if (settings.autoRefreshMinutes <= 0) return;
    const id = window.setInterval(() => void refreshAll(), settings.autoRefreshMinutes * 60 * 1000);
    return () => window.clearInterval(id);
  }, [settings.autoRefreshMinutes, refreshAll]);

  useEffect(() => {
    document.body.classList.toggle("reduced-motion", settings.reducedMotion);
  }, [settings.reducedMotion]);

  const handleDetect = async () => {
    setDetecting(true);
    setOnboardingMessage(null);
    try {
      const city = await detectCurrentCity();
      addCity(city);
    } catch (e) {
      console.error("Location detection failed:", e);
      const raw = e instanceof Error ? e.message.toLowerCase() : "";
      const friendly = raw.includes("denied")
        ? "Location permission denied. Search for a city instead."
        : raw.includes("timeout")
        ? "Location lookup timed out. Try again or search for a city."
        : "Couldn't detect your location. Check your connection or search for a city.";
      useToastStore.getState().showToast({
        message: friendly,
        tone: "error",
        durationMs: 6500,
        action: { label: "Retry", onClick: () => void handleDetect() },
      });
    } finally {
      setDetecting(false);
    }
  };

  const scene = entry?.data ? sceneFor(entry.data.current.weatherCode, entry.data.current.isDay) : null;
  const surface = scene?.surface ?? "rgba(255,255,255,0.12)";

  return (
    <div className="app">
      {scene && <AnimatedBackground scene={scene} reducedMotion={settings.reducedMotion} />}
      <div className="app-shell">
        <div className="topbar">
          <button
            type="button"
            onClick={handleDetect}
            disabled={detecting}
            aria-label={detecting ? "Locating" : "Detect current location"}
            title="Detect current location"
          >
            {detecting ? "Locating…" : <Icon name="location" size={18} />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (selectedCity) void loadWeather(selectedCity.id, true);
              else void refreshAll(true);
            }}
            aria-label="Refresh weather"
            title="Refresh weather"
          >
            <Icon name="refresh" size={18} />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
            title="Settings"
          >
            <Icon name="settings" size={18} />
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Add city"
            title="Add city"
          >
            <Icon name="plus" size={18} />
          </button>
        </div>
        <CityTabs />
        <div className="scroll-area">
          {!selectedCity && detecting && (
            <SkeletonDashboard label="Detecting your location…" />
          )}
          {!selectedCity && !detecting && (
            <div className="state-card fade-in">
              <div className="state-card-icon" aria-hidden="true">🌤️</div>
              <h2 className="state-card-title">Add a city to get started</h2>
              <p className="state-card-text">
                {onboardingMessage ??
                  "Search for a city to view live conditions, hourly trends, radar, and a 10-day forecast."}
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setSearchOpen(true)}
              >
                <Icon name="plus" size={16} /> Add city
              </button>
            </div>
          )}
          {selectedCity && entry?.status === "loading" && (
            <SkeletonDashboard label={`Loading ${selectedCity.name}…`} />
          )}
          {selectedCity && entry?.status === "error" && (
            <div className="state-card fade-in" role="alert">
              <div className="state-card-icon" aria-hidden="true">⚠️</div>
              <h2 className="state-card-title">Couldn’t load weather</h2>
              <p className="state-card-text">
                {entry.error || `Unable to fetch the forecast for ${selectedCity.name}.`}
              </p>
              <button
                type="button"
                className="btn-retry"
                onClick={() => loadWeather(selectedCity.id, true)}
              >
                Retry
              </button>
            </div>
          )}
          {selectedCity && entry?.status === "ready" && entry.data && (
            <>
              <AlertBanner />
              <HeroHeader
                city={selectedCity}
                weather={entry.data}
                lastUpdated={entry.lastUpdated}
                stale={entry.stale}
                onRefresh={() => void loadWeather(selectedCity.id, true)}
              />
              {isWideScreen ? (
                <div className="forecast-grid">
                  <div className="forecast-col">
                    <HourlyStrip weather={entry.data} surface={surface} />
                    <DailyForecast weather={entry.data} surface={surface} />
                  </div>
                  <div className="forecast-col">
                    {settings.showRadar && (
                      <ErrorBoundary scope="Radar Map" compact>
                        <RadarMap city={selectedCity} surface={surface} />
                      </ErrorBoundary>
                    )}
                    <DetailGrid weather={entry.data} airQuality={airQuality} surface={surface} />
                  </div>
                </div>
              ) : (
                <div className="forecast-col">
                  <HourlyStrip weather={entry.data} surface={surface} />
                  {settings.showRadar && (
                    <ErrorBoundary scope="Radar Map" compact>
                      <RadarMap city={selectedCity} surface={surface} />
                    </ErrorBoundary>
                  )}
                  <DailyForecast weather={entry.data} surface={surface} />
                  <DetailGrid weather={entry.data} airQuality={airQuality} surface={surface} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {searchOpen && <CitySearch onClose={() => setSearchOpen(false)} />}
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
      {trayPopupOpen && <TrayPopup onClose={() => setTrayPopupOpen(false)} />}
      <ToastContainer />
    </div>
  );
}
