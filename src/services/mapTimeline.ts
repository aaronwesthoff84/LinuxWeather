import { recentScans } from "./radarMotion";
import type { RadarFrame } from "./radarService";
export const START = -90,
  END = 60,
  STEP = 10;
export const nextOffset = (offset: number) => (offset >= END ? START : offset + STEP);

export function closestFrame(frames: RadarFrame[], now: number, offset: number) {
  const target = now + offset * 60000;
  let best = -1;
  let distance = (offset === 0 ? 20 : 10) * 60000;
  frames.forEach((frame, i) => {
    if (frame.forecast !== offset > 0) return;
    const delta = Math.abs(frame.timestamp - target);
    if (delta <= distance) {
      best = i;
      distance = delta;
    }
  });
  return best;
}

export function radarStep(frames: RadarFrame[], now: number, offset: number) {
  const scan = frames[closestFrame(frames, now, offset)];
  if (scan) return { scan, previous: undefined, ratio: 0, key: String(scan.timestamp) };
  if (offset <= 0) return;
  const pair = recentScans(frames, now);
  if (!pair) return;
  const target = now + offset * 60000;
  const { previous, latest } = pair;
  return {
    scan: latest,
    previous,
    ratio: (target - latest.timestamp) / (latest.timestamp - previous.timestamp),
    key: [previous.timestamp, latest.timestamp, target].join("/"),
  };
}
