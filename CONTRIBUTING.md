# Contributing

Thank you for contributing to LinuxWeather.

## Local setup

Install dependencies:

```bash
npm install
```

Run the frontend in a browser:

```bash
npm run dev:vite
```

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

If your change affects UI, layout, radar, settings, or data display, verify it in a live browser or Tauri window and confirm there are zero console errors.

## Pull request checklist

- Branch from `main` using a descriptive name.
- Keep changes focused on a single issue.
- Add or update unit tests for new or modified service/utility behavior.
- Reference the related issue (for example, `Closes #123`).
- Wait for all CI checks (`frontend`, `audit`, `rust`) to pass before merging.
