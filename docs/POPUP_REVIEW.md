# Weather popup review

Use this checklist to explore the detail views. In the detail views, hover, drag or tap a chart to read individual hours. With the chart focused, use arrow keys or Home and End. The upper strip samples hours at intervals that fit the available space. The cursor can select every hour.

| Screen | Content to check |
|---|---|
| 9 • Conditions | Actual and feels-like curves, weather icons, high and low labels, precipitation probability and totals, daily comparison and precipitation units |
| 10 • Wind | Direction arrows, speed and gust curves, gust shading, regional wind, peak gust comparison and Beaufort scale |
| 11 • Air Quality | Regional US AQI, same-time comparison, health information, highest pollutant subindex and six pollutant concentrations |
| 12 • Moon | Hourly timeline across three days either side of now, illumination, rise and set, distance, month navigation and estimated new and full moon times |
| 13 • Sunrise | Solar altitude by local hour, twilight times, longest daylight and 12 monthly averages |
| 14 • UV | Current and peak UV, category bands, hourly curve, summary, peak comparison and ten-day peaks |
| 15 • Averages | Temperature and precipitation tabs, today's temperature against historical hourly percentiles, daily summary and monthly averages |
| 16 • Precipitation | Daily accumulation, hourly intensity labels, probability, rolling totals, summary and saved precipitation unit |
| 17 • Visibility | Hourly values, range and comparison of daily maxima in miles |
| 18 • Humidity | Current humidity, dew point, hourly values, daily mean, dew point range and comparison of daily means |
| 19 • Pressure | Local surface pressure in inHg, trend arrows, three-hour change, daily low, mean and high |

## Forecast rows

- Precipitation shows peak probability on a common 0–100% scale for each day. An empty hourly gauge indicates 0%.
- Wind compares daily peak sustained speed and gusts in mph on one scale across all ten days. A dash indicates a missing gust reading.
- Both rows use daily summaries so the trimmed hourly cache does not shorten charts.

## Map and data behavior

- The map layer menu includes precipitation, satellite, temperature, US AQI and wind, all using the same colored basemap. All layers share a 150-minute window with Now at 60%. The satellite clock shows the observed scan time for history and the target time for projections. Hover over it for the source and scan age. When forecast tiles are missing, Projected radar estimates motion from two recent scans about 30 minutes apart and moves existing echoes forward. It cannot predict new storms, growth or decay. Historical precipitation playback buffers up to two scans ahead and estimates intermediate radar positions between adjacent observations. It falls back to a dissolve when motion is unclear or a scan arrives late. Satellite playback uses blue-white shading for infrared brightness and preserves the original samples for motion estimation. Temperature uses a fixed color scale with tenths of a degree and smooth transitions. Radar retains the last loaded frame during a delay and labels it if the next request fails. Reduced motion disables the transition. Satellite playback uses timestamped NOAA GOES infrared images where available. Projected clouds moves existing patterns based on two scans about 30 minutes apart. It cannot predict cloud formation or dissipation. Cloud model shows an hourly estimate when scans or motion data are missing.
- Open-Meteo supplies a projected 7 × 7 grid across a padded viewport and a separate city sample. The colors interpolate nearby grid samples. Animated particles follow interpolated wind vectors. Missing cells are left uncolored. These are coarse model estimates. Zooming in cannot create additional detail beyond the source model.
- Requests are debounced after moving the map and cached for ten minutes. Temperature and wind use the same batch. Wind and AQI sheets show the current regional field. Reduced motion leaves static wind strokes.
- Yesterday is separate from the ten-day forecast. Later dates compare with their immediate predecessor. Incomplete cached days cannot provide all comparisons. Refresh while online to load earlier hours.
- Precipitation defaults to inches. The existing picker in Conditions or Precipitation changes the dashboard, both sheets and Averages. The provider reports millimeters. The UI converts amounts once, at display time. Rolling totals use the last completed hourly boundary.
- Averages loads Open-Meteo archive data from 1970 through the last completed year on demand. The shaded band uses the 10th and 90th percentiles for each local hour. The daily summary uses the 10th percentile of daily lows and 90th percentile of daily highs. Monthly precipitation uses complete months. When hourly history fails, the chart explicitly reports that the band is unavailable.
- SunCalc estimates solar altitude, moon phases, lunar distance and rise and set times. Times are shown in the selected city's zone.

## Remaining differences

The palettes and layout approximate the supplied screenshots. They use Open-Meteo, RainViewer and OpenStreetMap data and may differ from Apple Weather. No news feed or additional unit pickers were added. Native Linux WebKit rendering needs a separate check.

## Regression checks

Open all 11 reference sheets plus Wind Gusts and Cloud Cover. Scroll to the bottom and close with Escape. Check chart tooltips, both Averages tabs, Moon timeline and calendar navigation, and both precipitation units. Verify the map menu, timeline, animation, zoom and pan in embedded and fullscreen layouts.
