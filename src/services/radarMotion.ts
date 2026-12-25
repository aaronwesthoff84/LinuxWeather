import type { RadarFrame } from "./radarService";

export function recentScans(frames: RadarFrame[], now: number) {
  const scans = frames.filter((f) => !f.forecast && f.timestamp <= now);
  const latest = scans.pop();
  if (!latest || now - latest.timestamp > 20 * 60000) return;
  const previous = scans.reverse().find((f) => latest.timestamp - f.timestamp >= 30 * 60000);
  if (previous && latest.timestamp - previous.timestamp <= 40 * 60000) return { previous, latest };
}

type Raster = Pick<ImageData, "width" | "height" | "data">;

function signal(image: Raster, infrared: boolean) {
  const pixels = new Uint8Array(image.width * image.height);
  const rgba = image.data;
  for (let i = 0; i < pixels.length; i++) {
    if (infrared) {
      // Cold, bright cloud tops carry more motion information than the grey surface.
      const cold = Math.max(0, rgba[i * 4]! - 110);
      pixels[i] = (Math.min(255, (cold * cold) / 65) * rgba[i * 4 + 3]!) / 255;
      continue;
    }
    // Preserve intensity changes even when adjacent echoes have identical opacity.
    pixels[i] =
      rgba[4 * i + 3]! * (0.45 + (0.35 * rgba[4 * i]!) / 255 + (0.2 * rgba[4 * i + 1]!) / 255);
  }
  return pixels;
}

// Match overlapping patches, then blend nearby motion estimates to avoid tile seams.
export function estimateMotion(
  previous: Raster,
  latest: Raster,
  radius: number,
  infrared = false,
  stagger = false
) {
  const { width, height } = latest;
  const a = signal(previous, infrared),
    b = signal(latest, infrared);
  const spacing = 80;
  const vectors = [];
  for (let y = 0; y < height + spacing; y += spacing) {
    for (let x = 0; x < width + spacing; x += spacing) {
      const indices: number[] = [];
      let energy = 0;
      for (
        let j = Math.max(radius, y - spacing);
        j < Math.min(height - radius, y + spacing);
        j += 4
      ) {
        for (
          let i = Math.max(radius, x - spacing);
          i < Math.min(width - radius, x + spacing);
          i += 4
        ) {
          // Sample all four subpixel phases across each patch. A regular
          // stride can underestimate historical movement by up to three pixels.
          const sx = stagger ? Math.min(width - radius - 1, i + ((j >> 2) & 3)) : i;
          const sy = stagger ? Math.min(height - radius - 1, j + ((i >> 2) & 3)) : j;
          const k = sy * width + sx;
          indices.push(k);
          energy += b[k]! ** 2;
        }
      }
      if (!energy) continue;
      let dx = 0,
        dy = 0,
        best = 0;
      // Normalized correlation penalizes missing echoes and unrelated extra rain.
      const score = (u: number, v: number) => {
        const shift = v * width + u;
        let dot = 0,
          norm = energy;
        for (let n = 0; n < indices.length; n++) {
          const k = indices[n]!,
            old = a[k - shift]!;
          dot += old * b[k]!;
          norm += old * old;
        }
        const similarity = (2 * dot) / norm - (0.025 * (u * u + v * v)) / (radius * radius);
        if (similarity > best) {
          best = similarity;
          dx = u;
          dy = v;
        }
      };
      const step = radius > 6 ? 3 : 1;
      for (let v = -radius; v <= radius; v += step)
        for (let u = -radius; u <= radius; u += step) score(u, v);
      if (step > 1) {
        const cx = dx,
          cy = dy;
        for (let v = Math.max(-radius, cy - 2); v <= Math.min(radius, cy + 2); v++)
          for (let u = Math.max(-radius, cx - 2); u <= Math.min(radius, cx + 2); u++) score(u, v);
      }
      if (best > 0.25)
        vectors.push({ x, y, dx, dy, weight: best ** 2 * Math.min(1, energy / 100000) });
    }
  }
  return vectors;
}

// Backward sampling keeps the original radar palette and avoids gaps between moving cells.
export function projectRadar(
  image: Raster,
  vectors: ReturnType<typeof estimateMotion>,
  ratio: number
) {
  const { width, height, data } = image;
  if (!vectors.length) return data;
  const out = new Uint8ClampedArray(data.length);
  const step = 16;
  const cols = Math.ceil(width / step) + 1;
  const field = Array.from({ length: cols * (Math.ceil(height / step) + 1) }, (_, i) => {
    const x = (i % cols) * step,
      y = Math.floor(i / cols) * step;
    let sum = 0,
      u = 0,
      v = 0;
    for (const m of vectors) {
      const d = (x - m.x - m.dx * ratio) ** 2 + (y - m.y - m.dy * ratio) ** 2;
      if (d > 320 ** 2) continue;
      const w = m.weight / (1 + d / 10000) ** 3;
      sum += w;
      u += m.dx * w;
      v += m.dy * w;
    }
    return { u: sum ? (u * ratio) / sum : 0, v: sum ? (v * ratio) / sum : 0 };
  });
  const src = new Uint32Array(data.buffer, data.byteOffset, data.length / 4),
    dest = new Uint32Array(out.buffer);
  for (let y = 0; y < height; y++) {
    const fy = (y % step) / step;
    for (let x = 0; x < width; x++) {
      const fx = (x % step) / step;
      const i = Math.floor(y / step) * cols + Math.floor(x / step);
      const a = field[i]!,
        b = field[i + 1]!,
        c = field[i + cols]!,
        d = field[i + cols + 1]!;
      const sx =
        x - Math.round((a.u * (1 - fx) + b.u * fx) * (1 - fy) + (c.u * (1 - fx) + d.u * fx) * fy);
      const sy =
        y - Math.round((a.v * (1 - fx) + b.v * fx) * (1 - fy) + (c.v * (1 - fx) + d.v * fx) * fy);
      if (sx >= 0 && sy >= 0 && sx < width && sy < height)
        dest[y * width + x] = src[sy * width + sx]!;
    }
  }
  return out;
}

// Match historical detail at common desktop sizes. Bound memory on larger displays.
export function radarSourceZoom(zoom: number, width: number, height: number) {
  const limit = Math.floor(Math.log2(2048 / Math.max(1, width, height)));
  return Math.max(0, Math.min(7, zoom, zoom + limit));
}

export function coversRadarView(
  sourceZoom: number,
  zoom: number,
  width: number,
  height: number,
  center: { x: number; y: number },
  size: { x: number; y: number }
) {
  if (sourceZoom !== radarSourceZoom(zoom, width, height)) return false;
  const scale = 2 ** (sourceZoom - zoom);
  const dx = (width * scale) / 2,
    dy = (height * scale) / 2;
  return center.x >= dx && center.y >= dy && center.x + dx <= size.x && center.y + dy <= size.y;
}
