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
