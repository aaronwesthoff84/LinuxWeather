# Install, update, and run Weather

Weather is a personal desktop weather app for Windows and Linux. You don't need an API key or an account. The current release is **1.1.0**, and `main` is the maintained branch.

## 1. Install the desktop app (recommended)

You do not need to clone the source repository or install Node.js or Rust to use the prebuilt app.

### CachyOS / Arch Linux (64-bit x86_64)

1. Go to the [Weather 1.1.0 release](https://github.com/aaronwesthoff84/LinuxWeather/releases/tag/v1.1.0) and download `weather-app-1.1.0-1-x86_64.pkg.tar.zst`.
2. Open a terminal in the folder where you downloaded the file (for example, `cd ~/Downloads`). Quit any currently running Weather app.
3. On an up-to-date CachyOS or Arch system, install or replace the package:

   ```sh
   sudo pacman -U ./weather-app-1.1.0-1-x86_64.pkg.tar.zst
   ```

4. Open **Weather** from the application menu, or run:

   ```sh
   weather-app
   ```

The commands work in Fish or Bash. To download the exact package directly from GitHub, run `curl -fLO https://github.com/aaronwesthoff84/LinuxWeather/releases/download/v1.1.0/weather-app-1.1.0-1-x86_64.pkg.tar.zst` in your download folder, then follow step 3.

### Windows (64-bit)

1. Download `Weather_1.1.0_x64-setup.exe` from the [same release](https://github.com/aaronwesthoff84/LinuxWeather/releases/tag/v1.1.0).
2. Quit Weather if it is open, including its system tray icon. Run the downloaded installer and follow the prompts.
3. Open **Weather** from the Start menu. The installer may show an unsigned-publisher notice; the file is distributed through the repository's release page.

For either platform: the application identifier is `com.aaronwesthoff.weather`. Earlier builds used a different identifier. Saved cities and settings from those builds may be in a different data folder; there is no need to delete them. Add your cities through the app if required.

## 2. Update a cloned copy of the repository

Use this if you already have a Git checkout and want the newest source. Quit the development server first. Open a terminal inside your existing `LinuxWeather` folder. Check that you have no unfinished local changes:

```sh
git status --short
```

If it lists changes you want to keep, save them before switching branches. Otherwise run:

```sh
git fetch origin
git switch main
git pull --ff-only origin main
npm ci
```

`git pull --ff-only` updates without rewriting local history. `npm ci` installs the versions in the project's lock file. It requires Node.js 22.12 or newer and npm. Use a separate checkout for Windows and Linux so each system has its own `node_modules`.

If you do not already have a copy, run `git clone https://github.com/aaronwesthoff84/LinuxWeather.git` and `cd LinuxWeather` before `npm ci`.

## 3. Run the development server

From your updated repository folder, run:

```sh
npm run dev:vite -- --host 127.0.0.1 --port 5181 --strictPort
```

Open [http://127.0.0.1:5181/](http://127.0.0.1:5181/) in a browser. Keep the terminal open while you use the app, and press **Ctrl+C** when finished. A private browser window starts with its own settings.

For the native development window, install the Rust and platform build dependencies described in the [README](../README.md#prerequisites), stop the browser development server, and run `npm run dev` from the repository folder.

## 4. Get started with the app

1. Select **Add city**, search for a city, and choose it from the results.
2. Use the hourly and ten-day forecasts to explore conditions, precipitation and wind. Select a detail card to see its chart.
3. Open **Layers** on the map and select Precipitation, Satellite, Temperature, Air Quality or Wind. All five use the same colored map background.
4. Drag the timeline or press **Play** to explore the last 90 minutes and next 60 minutes. Select **Now** to return to the current time. Observations and estimates are labeled separately.
5. Use Settings to manage cities, weather alerts, animation preferences and refresh intervals.

See the [README](../README.md) for features, data sources and developer information. The [detail-view guide](POPUP_REVIEW.md) explains the forecast charts and map behavior.
