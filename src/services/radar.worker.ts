import { estimateMotion, projectRadar } from "./radarMotion";

type Setup = { infrared: boolean; older: ImageData; image: ImageData; radius: number };
let latest: ImageData;
let motion: ReturnType<typeof estimateMotion>;

self.onmessage = ({ data }: MessageEvent<Setup | number>) => {
  if (typeof data !== "number") {
    latest = data.image;
    motion = estimateMotion(data.older, latest, data.radius, data.infrared);
    return;
  }
  const pixels = projectRadar(latest, motion, data);
  // A clear scan may return the source buffer. Keep it for subsequent frames.
  const result = pixels === latest.data ? pixels.slice() : pixels;
  self.postMessage({ ratio: data, pixels: result }, { transfer: [result.buffer] });
};
