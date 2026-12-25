# Weather

An iOS-style desktop weather app built for Linux (primary target) with cross-platform support through Tauri 2, React, and TypeScript. It uses free Open-Meteo data and requires no API key.

![LinuxWeather desktop dashboard](docs/screenshot-desktop.png)

## Features

- Hero header with current temperature (°F), condition glyph, today's H/L, city-local sunrise/sunset, and a clickable refresh status with stale-data indicator
- Condition- and day/night-aware animated gradient background with rain and snow particles (respects reduced motion)
- Horizontally scrolling 24-hour forecast with an inline SVG temperature sparkline, 2-hour precipitation nowcast chart, precipitation probability, and an hour detail sheet
- 10-day forecast with temperature range bars scaled across the global low and high
- Detail grid with UV index, Sunrise/Sunset (day length and golden hour), Moon Phase, Wind, Wind Gusts, Cloud Cover, Precipitation, Feels Like, Humidity (with dew point), Visibility, Pressure, and Air Quality (US AQI with severity bar)
- Fullscreen map with precipitation radar, satellite imagery, temperature, air quality and animated wind. Select Layers to change views. Scrub from 90 minutes ago to 60 minutes ahead in 10-minute steps. Select Now to return to the current time. When forecast tiles are missing, Projected radar estimates motion from two recent scans about 30 minutes apart and moves existing echoes forward. It cannot predict new storms, growth or decay. If radar is unavailable, the map displays a notice. Satellite playback uses timestamped NOAA GOES infrared images where available. Projected clouds moves existing patterns based on two scans about 30 minutes apart. It cannot predict cloud formation or dissipation. Cloud model shows an hourly estimate when scans or motion data are missing. Regional estimates use a 7 × 7 grid of Open-Meteo forecasts, with a separate reading for the city.
- Interactive detail charts with hover, touch, arrow keys and Home/End. Open Averages for historical daily, hourly and monthly temperature comparisons.
- NOAA/NWS active weather alerts banner (United States only)
- System tray icon with live temperature readout and a standalone quick-glance popup window
- City manager: search and add cities, add by coordinates, rename, pin favorites, reorder, remove with Undo toast, detect current location, and switch via city pills
- Offline-first trimmed `localStorage` cache with automatic retry when back online
- Settings sheet persisted to `localStorage`
- Automatic Wayland compatibility workarounds (see [Wayland support](#wayland-support))
- Responsive layout: two-column forecast grid at ≥1100 px (stacked below), and a detail grid that reflows from 2 to 3 to 4 columns

## Architecture

```
src/         # Frontend (TypeScript / React)
  data/        # HTTP clients + types/normalization (no React)
  services/    # weather, location, air quality, astronomy, cache, units, scene, settings, radar
  store/       # Zustand state with versioned persist middleware + toast store
  utils/       # formatting helpers
  ui/          # components + design tokens
  assets/      # SVG icons / branding
src-tauri/   # Native shell (Rust / Tauri 2)
scripts/     # launcher helpers
packaging/   # .desktop file + distro packaging assets
docs/        # screenshots and documentation assets
```

Layer direction is UI -> Service -> Data. No `fetch` calls belong in the UI layer.

## Data sources and attribution

| Service | Used for | Attribution / terms | Notes |
| --- | --- | --- | --- |
| [Open-Meteo](https://open-meteo.com) | Forecasts, geocoding, air quality | Attribution expected on the free tier | No API key required; free-tier rate limits apply |
| [NOAA nowCOAST](https://nowcoast.noaa.gov/) | GOES infrared scans, checked every five minutes | Map attribution and scan time tooltip | Coverage and resolution vary by location |
| [RainViewer](https://rainviewer.com) | Precipitation radar and satellite infrared tiles | Attribution displayed in the map footer | Free tier caps native radar tiles at zoom 7 |
| [NOAA / NWS](https://www.weather.gov) | Active weather alerts | Attribution displayed in Settings | United States only; requires an identifying `User-Agent` |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Radar basemap tiles | `© OpenStreetMap` displayed in the map footer | Uses an identifying `User-Agent` per tile usage policy |
| [ipapi.co](https://ipapi.co) | IP-based location fallback | Used only when browser geolocation is unavailable | Free-tier rate limits apply |

The app displays temperatures in Fahrenheit (°F) only and does not use or accept API keys.

## Quick start

> Security note: `npm run dev:vite` binds to `0.0.0.0` (`host: true`), making the dev server visible to devices on the same local network. Use it only on trusted networks.

```bash
git clone https://github.com/aaronwesthoff84/LinuxWeather.git
cd LinuxWeather

# Install dependencies
npm install

# Run in the browser
npm run dev:vite

# Run the native desktop window (requires Rust)
npm run dev
```

### Verification commands

```bash
npm run typecheck
npm run lint
npm test
npm run build:vite
cd src-tauri && cargo check
```

### Map playback check

Start Vite and set `WEATHER_URL` to its local address (default `http://127.0.0.1:5181/`). The optional browser test uses Python 3.11+, Pillow and Playwright with Chromium. Run `python -m pip install playwright pillow`, then `python -m playwright install chromium` and `python scripts/test-map-playback.py`. To use installed Chrome, set `CHROME_CHANNEL=chrome`.

The test uses synthetic weather and satellite responses in a fresh browser context. It checks both layouts, cache reuse, zooms 4–11, playback continuity, HTTP 429 fallback and layer teardown. The radar check delays one scan beyond the playback interval and monitors the entire loop for gaps. The test also checks marker centering and air quality after loading cached weather. Timings describe this fixture only.

## Prerequisites

### Linux (primary target)

Build dependencies:

```bash
# Ubuntu / Debian
sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev

# Fedora
sudo dnf install -y webkit2gtk4.1-devel openssl-devel curl wget file \
  libappindicator-gtk3-devel librsvg2-devel
sudo dnf group install -y "C Development Tools and Libraries"

# Arch
sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl \
  libayatana-appindicator librsvg
```

Runtime dependencies (for packaged `.deb` installs on Ubuntu / Debian):

- `libwebkit2gtk-4.1-0`
- `libgtk-3-0`

### macOS

```bash
xcode-select --install
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"
```

### Windows

Install Visual Studio Build Tools with the "Desktop development with C++" workload, then install Rust via [rustup](https://rustup.rs/).

## Build a distributable

```bash
npm run build
```

Outputs per platform:

- Linux: `src-tauri/target/release/bundle/appimage/*.AppImage`, `.deb`
- macOS: `src-tauri/target/release/bundle/dmg/*.dmg`
- Windows: `src-tauri/target/release/bundle/msi/*.msi`, `.exe`

## Wayland support

Tauri uses WebKitGTK, which can show rendering issues on Wayland (GNOME 45+, KDE 6+, Sway, Hyprland) because of its default DMABUF renderer. Symptoms include a black window, flickering, crashes, or blurry text.

### Automatic fix

The Rust shell sets three environment variables in `src-tauri/src/main.rs` before the webview initializes:

| Variable | Value | Purpose |
| --- | --- | --- |
| `WEBKIT_DISABLE_DMABUF_RENDERER` | `1` | Disables the DMABUF path on WebKitGTK 2.42+ |
| `WEBKIT_DISABLE_COMPOSITING_MODE` | `1` | Fallback for older WebKitGTK on Ubuntu 22.04 / Debian stable |
| `__GL_GSYNC_ALLOWED` | `0` | Reduces NVIDIA + Wayland frame-pacing stutter |

These values are only set if you have not already overridden them. Export `WEATHER_APP_NO_FIXUPS=1` before launch to skip all automatic fixups.

To force XWayland on a specific machine:

```bash
GDK_BACKEND=x11 weather-app
```

### Desktop launcher (.desktop entry)

Install `packaging/weather-app.desktop` system-wide:

```bash
sudo install -Dm644 packaging/weather-app.desktop \
  /usr/share/applications/weather-app.desktop
```

Or per user:

```bash
install -Dm644 packaging/weather-app.desktop \
  ~/.local/share/applications/weather-app.desktop
update-desktop-database ~/.local/share/applications
```

### Checking your display server

```bash
echo "$XDG_SESSION_TYPE"   # 'wayland' or 'x11'
echo "$WAYLAND_DISPLAY"    # set on Wayland, unset on X11
```

## Settings

Settings and saved cities are persisted to `localStorage` across restarts (with trimmed weather cache data to avoid quota errors).

| Setting | Default | Description |
| --- | --- | --- |
| Reduced motion (`reducedMotion`) | Off | Disables the animated background and weather particles |
| Show radar (`showRadar`) | On | Toggles the weather map card |
| Radar layer (`radarLayer`) | `precipitation` | Selects `precipitation`, `temperature`, `airQuality`, `wind` or `satellite` |
| Precipitation unit (`rainUnit`) | `in` | The existing precipitation picker updates all rain amounts and saves the choice |
| Show weather alerts (`showAlerts`) | On | Shows active NOAA/NWS weather alerts (US only) above the forecast |
| System tray icon (`showTray`) | On | Shows the weather icon and live temperature in the desktop tray |
| Auto-refresh (`autoRefreshMinutes`) | `15` min | Background refresh interval: `0` (Off), `5`, `15`, `30`, or `60` min |
| Detect location on first launch (`autoDetectOnFirstLaunch`) | On | Attempts to detect your location when no cities are saved |

Temperature units are fixed to Fahrenheit (°F) and there is no API key setting.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Radar overlay looks blurry or disappears when zoomed in | RainViewer's free tier caps native radar tiles at zoom 7 | Zoom out to level 7 or lower; the map shows a notice when zoomed past the cap |
| Weather alerts never appear | NWS only covers US locations, or alerts are toggled off | Check that the selected city is in the US and "Show Weather Alerts" is enabled in Settings |
| Window is black, flickers, or crashes on Wayland | WebKitGTK DMABUF or compositing conflict | Keep default fixups enabled (do not set `WEATHER_APP_NO_FIXUPS=1`), or launch with `GDK_BACKEND=x11` |
| Location detection picks the wrong city | Browser geolocation is unavailable and `ipapi.co` IP fallback resolves to your ISP hub | Search for your city manually or add it by latitude and longitude in Settings |
| Displayed data looks outdated while offline | Network request failed and the app fell back to cached weather | Wait for reconnection (automatic retry triggers on `online`) or click the "Updated ..." button in the hero header to refresh |
| Times look wrong for another city | Old cached data from before timezone support | Click the refresh button in the top bar or clear app data in Settings -> Reset |

## License

MIT
