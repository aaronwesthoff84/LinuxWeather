# Contributing

Thank you for contributing to LinuxWeather.

## Local setup

Install dependencies:

```bash
npm ci
```

Run the frontend in a browser (see the [installation guide](docs/INSTALL.md)):

```bash
npm run dev:vite -- --host 127.0.0.1 --port 5181 --strictPort
```

Open http://127.0.0.1:5181/ and stop the server with Ctrl+C when finished.

Run the native Tauri desktop app (requires Rust and platform build dependencies listed in `README.md`):

```bash
npm run dev
```

## Architecture

- `src/data/`: HTTP clients, API types, and normalization (no React)
- `src/services/`: domain logic (weather, location, air quality, astronomy, cache, units, scene, settings, radar)
- `src/store/`: Zustand stores (`useAppStore`, `useToastStore`)
- `src/ui/`: React components and styles
- `src/utils/`: shared formatting helpers
- `src-tauri/`: Rust / Tauri 2 native shell and system tray

Follow the one-way dependency flow: UI -> Service -> Data. Do not call `fetch` directly from UI components.

## Checks before opening a pull request

Run all applicable checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build:vite
cd src-tauri && cargo check
```

If your change affects UI, layout, radar, settings, or data display, verify it in a browser or Tauri window. For maps, run `scripts/test-map-playback.py` and `scripts/test-map-basemap.py` using the README instructions.

## Pull request checklist

- Branch from `main` using a descriptive name.
- Keep changes focused on a single issue.
- Add or update unit tests for new or modified service/utility behavior.
- Reference the related issue (for example, `Closes #123`).
- Wait for all CI checks (`frontend`, `audit`, `rust`) to pass before merging.
