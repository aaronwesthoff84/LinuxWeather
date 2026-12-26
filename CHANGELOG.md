# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.1] - 2026-12-26

### Changed
- Native Linux now leaves hardware compositing available by default, with optional renderer selection and separate WSLg compatibility defaults.

## [1.1.0] - 2026-12-26

### Added
- Dashboard and fullscreen maps with five layers: precipitation, satellite, temperature, air quality and wind.
- Timestamped GOES satellite observations for the past 90 minutes and labeled cloud-motion projections for the next 60 minutes.
- Timeline playback and scrub controls; map source, scan time, coverage and resolution labels.
- Interactive forecast detail charts and weather averages.
- Automated map playback, zoom and colored-basemap checks.
- Downloadable Windows installer and x86_64 CachyOS/Arch Linux package.
- Open-Meteo Air Quality card with US AQI severity bar.
- 2-hour precipitation nowcast (`minutely_15`) and interactive hourly detail charts.
- City manager with custom names, favorites, reordering, add-by-coordinates, inline temperature and glyph rows, and Undo toast on removal.
- Astronomy service with day length, golden hour, and synodic moon phase card.
- Offline-first trimmed `localStorage` cache, stale-data indicator, manual refresh button, and automatic retry on reconnection.
- Toast notification system (`useToastStore` and `ToastContainer`), skeleton loading state, empty state, and React error boundaries.
- Dedicated always-on-top Tauri tray popup window.
- Vitest unit test suite, ESLint flat config, Prettier, GitHub Actions CI (`frontend`, `audit`, `rust`), and Dependabot.
- Real Open-Meteo fields for visibility, wind gusts, cloud cover, dew point, and snowfall.
- Comprehensive README overhaul, data source attributions, troubleshooting table, and repository templates.

### Changed
- Consistent colored basemap across all five map layers.
- Desktop application identifier `com.aaronwesthoff.weather`; publisher and application author Aaron Westhoff.
- Precipitation and wind forecast rows use a common daily scale; forecast and detail views share the selected precipitation unit.
- Linux desktop and shell launchers share the same startup configuration.
- Locked temperature display to Fahrenheit (°F) and removed the unused API key setting.
- Upgraded frontend and Tauri dependencies to current major versions (`react` 19, `vite` 8, `vitest` 5, `zustand` 5, `tauri` 2.13) with zero high-severity audit vulnerabilities.
- Single-sourced `APP_VERSION` from `package.json`.
- Replaced native `<select>` for auto-refresh with a keyboard-accessible segmented radio picker and improved accessibility across controls.
- Replaced emoji top-bar controls with consistent inline SVG icons.
- Switched to Latin-only Inter font imports to reduce bundle asset count.

### Fixed
- Removed `localStorage.clear()` on startup so saved cities and settings persist across restarts.
- Fixed timezone handling using Open-Meteo `unixtime` timestamps and city IANA timezones.
- Added `https://api.weather.gov` and Open-Meteo air quality origins to the Tauri CSP `connect-src`.
- Added request timeouts and `AbortController` guards for city switching and network clients.
- Fixed RainViewer zoom-7 cap notice and removed `crossOrigin: true` tile CORS errors.
- Fixed `User-Agent` handling for OpenStreetMap and removed forbidden browser `User-Agent` header on NWS requests.
- Fixed mobile 390px overflow on radar header toggles and duplicate native search clear icon.
- Normalized negative wind degrees in compass conversion.
- Removed unused `tauri-plugin-shell` dependency and committed `src-tauri/Cargo.lock`.

### Desktop features
- System tray icon with quick-glance popup.
- NOAA/NWS active weather alerts (United States only).
- Satellite infrared radar layer toggle.
- Hour detail sheet.

- Simplified layout to a responsive forecast view without a desktop sidebar.
- Added Wayland WebKitGTK environment variable workarounds in `src-tauri/src/main.rs`.

## [1.0.0]

### Added
- Initial release with hero header, animated weather background, hourly strip, 10-day forecast, detail grid, RainViewer radar map, city search, and settings persistence.
