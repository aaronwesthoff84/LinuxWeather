import L from "leaflet";

export async function mosaic(
  template: string,
  zoom: number,
  origin: L.Point,
  size: L.Point,
  signal: AbortSignal
) {
  const canvas = document.createElement("canvas");
  canvas.width = size.x;
  canvas.height = size.y;
  const context = canvas.getContext("2d")!;
  const tiles: Array<() => Promise<void>> = [];
  const count = 2 ** zoom;
  for (
    let y = Math.max(0, Math.floor(origin.y / 256));
    y < Math.min(count, Math.ceil((origin.y + size.y) / 256));
    y++
  ) {
    for (let x = Math.floor(origin.x / 256); x < Math.ceil((origin.x + size.x) / 256); x++) {
      tiles.push(async () => {
        signal.throwIfAborted();
        const img = new Image();
        img.crossOrigin = "anonymous";
        const stop = () => img.removeAttribute("src");
        signal.addEventListener("abort", stop, { once: true });
        try {
          img.src = L.Util.template(template, { x: ((x % count) + count) % count, y, z: zoom });
          await img.decode();
          signal.throwIfAborted();
          context.drawImage(img, x * 256 - origin.x, y * 256 - origin.y);
        } finally {
          signal.removeEventListener("abort", stop);
        }
      });
    }
  }
  // Limit parallel tile decodes during playback and stop queued work on a seek.
  async function consume() {
    while (tiles.length) await tiles.pop()!();
  }
  await Promise.all(Array.from({ length: Math.min(6, tiles.length) }, consume));
  signal.throwIfAborted();
  return context.getImageData(0, 0, size.x, size.y);
}
