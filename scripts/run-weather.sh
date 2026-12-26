#!/usr/bin/env bash
# Wayland-compatible launcher for the Weather AppImage / installed binary.
#
# Usage:
#   ./scripts/run-weather.sh [path-to-binary-or-appimage]
#
# If no argument is given, this script tries (in order):
#   1. ./Weather.AppImage in the current directory
#   2. /usr/bin/weather-app (system install)
#   3. ./src-tauri/target/release/weather-app (dev build)
#
# Let the binary apply Linux defaults and honor WEATHER_APP_NO_FIXUPS.
set -euo pipefail

# Resolve binary
if [ "$#" -ge 1 ]; then
  BIN="$1"
  shift
elif [ -x "./Weather.AppImage" ]; then
  BIN="./Weather.AppImage"
elif [ -x "/usr/bin/weather-app" ]; then
  BIN="/usr/bin/weather-app"
elif [ -x "./src-tauri/target/release/weather-app" ]; then
  BIN="./src-tauri/target/release/weather-app"
else
  echo "Could not find Weather binary. Pass a path as the first argument." >&2
  exit 1
fi

echo "Launching: $BIN"
exec "$BIN" "$@"
