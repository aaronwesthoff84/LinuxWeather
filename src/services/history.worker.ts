import { historyMotion, historyTexture } from "./radarHistory";

let interpolate: ReturnType<typeof historyMotion>;
self.onmessage = ({
  data,
}: MessageEvent<{ older: ImageData; newer: ImageData; radius: number; gpu: boolean } | number>) => {
  if (typeof data !== "number") {
    if (data.gpu) {
      const texture = historyTexture(data.older, data.newer, data.radius);
      self.postMessage(
        { ready: !!texture, texture },
        { transfer: texture ? [texture.pixels.buffer] : [] }
      );
      return;
    }
    interpolate = historyMotion(data.older, data.newer, data.radius);
    self.postMessage({ ready: !!interpolate }, { transfer: [] });
  } else if (interpolate) {
    const pixels = interpolate(data);
    self.postMessage({ pixels }, { transfer: [pixels.buffer] });
  }
};
