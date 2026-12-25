import { historyMotion } from "./radarHistory";

let interpolate: ReturnType<typeof historyMotion>;
self.onmessage = ({
  data,
}: MessageEvent<{ older: ImageData; newer: ImageData; radius: number } | number>) => {
  if (typeof data !== "number") {
    interpolate = historyMotion(data.older, data.newer, data.radius);
    self.postMessage({ ready: !!interpolate }, { transfer: [] });
  } else if (interpolate) {
    const pixels = interpolate(data);
    self.postMessage({ pixels }, { transfer: [pixels.buffer] });
  }
};
