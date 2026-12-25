import { estimateMotion } from "./radarMotion";

type Raster = Pick<ImageData, "data" | "width" | "height">;

// Track only pixels with a radar return. The same displacement field is used
// in both directions so matching echoes meet at the same intermediate point.
export function historyField(older: Raster, newer: Raster, radius: number) {
  const vectors = estimateMotion(older, newer, radius, false, true);
  if (!vectors.some((v) => v.dx || v.dy)) return;
  const { width, height } = older;
  const stride = 16,
    cols = Math.ceil(width / stride) + 1,
    rows = Math.ceil(height / stride) + 1;
  function grid(backward: boolean) {
    return Array.from({ length: cols * rows }, (_, i) => {
      const x = (i % cols) * stride,
        y = Math.floor(i / cols) * stride;
      let sum = 0,
        u = 0,
        v = 0;
      for (const m of vectors) {
        const dx = x - m.x + (backward ? 0 : m.dx),
          dy = y - m.y + (backward ? 0 : m.dy);
        const d = dx * dx + dy * dy;
        if (d > 320 ** 2) continue;
        const w = m.weight / (1 + d / 10000) ** 3;
        sum += w;
        u += w * m.dx;
        v += w * m.dy;
      }
      return { u: sum ? u / sum : 0, v: sum ? v / sum : 0 };
    });
  }
  return { stride, cols, rows, forward: grid(false), backward: grid(true) };
}

export function historyTexture(older: Raster, newer: Raster, radius: number) {
  const field = historyField(older, newer, radius);
  if (!field) return;
  const { stride, cols, rows, forward, backward } = field;
  // Signed displacements at 1/8 pixel precision, two components per endpoint.
  const pixels = new Uint8ClampedArray(cols * rows * 4);
  for (let i = 0; i < forward.length; i++) {
    const a = forward[i]!,
      b = backward[i]!;
    pixels.set([128 + a.u * 8, 128 + a.v * 8, 128 + b.u * 8, 128 + b.v * 8], 4 * i);
  }
  return { pixels, cols, rows, stride };
}
export type MotionTexture = NonNullable<ReturnType<typeof historyTexture>>;

export function historyMotion(older: Raster, newer: Raster, radius: number) {
  const grid = historyField(older, newer, radius);
  if (!grid) return;
  const { width, height } = older;
  const { stride, cols, forward, backward: reverse } = grid;
  function particles(image: Raster, backward: boolean) {
    const source = image.data;
    const field = backward ? reverse : forward;
    let n = 0;
    for (let i = 3; i < source.length; i += 4) if (source[i]) n++;
    const indices = new Uint32Array(n),
      vx = new Float32Array(n),
      vy = new Float32Array(n);
    let j = 0;
    for (let k = 0; k < width * height; k++) {
      if (!source[k * 4 + 3]) continue;
      const x = k % width,
        y = Math.floor(k / width);
      const i = Math.floor(y / stride) * cols + Math.floor(x / stride);
      const fx = (x % stride) / stride,
        fy = (y % stride) / stride;
      const sample = (key: "u" | "v") =>
        (field[i]![key] * (1 - fx) + field[i + 1]![key] * fx) * (1 - fy) +
        (field[i + cols]![key] * (1 - fx) + field[i + cols + 1]![key] * fx) * fy;
      indices[j] = k;
      vx[j] = sample("u");
      vy[j] = sample("v");
      j++;
    }
    return { indices, vx, vy, source };
  }
  const a = particles(older, false),
    b = particles(newer, true);
  const accum = new Float32Array(width * height * 4);
  // Bilinear splatting with premultiplied alpha preserves faint, moving edges.
  function draw(layer: typeof a, shift: number, weight: number) {
    const { indices, vx, vy, source } = layer;
    for (let i = 0; i < indices.length; i++) {
      const k = indices[i]!,
        p = k * 4;
      const x = (k % width) + shift * vx[i]!,
        y = Math.floor(k / width) + shift * vy[i]!;
      if (x < 0 || y < 0 || x >= width - 1 || y >= height - 1) continue;
      const left = Math.floor(x),
        top = Math.floor(y),
        fx = x - left,
        fy = y - top;
      for (let corner = 0; corner < 4; corner++) {
        const index = ((top + (corner >> 1)) * width + left + (corner & 1)) * 4;
        const alpha =
          source[p + 3]! * weight * (corner & 1 ? fx : 1 - fx) * (corner & 2 ? fy : 1 - fy);
        accum[index]! += source[p]! * alpha;
        accum[index + 1]! += source[p + 1]! * alpha;
        accum[index + 2]! += source[p + 2]! * alpha;
        accum[index + 3]! += alpha;
      }
    }
  }
  return (t: number) => {
    accum.fill(0);
    draw(a, t, 1 - t);
    draw(b, t - 1, t);
    const result = new Uint8ClampedArray(accum.length);
    for (let i = 0; i < result.length; i += 4) {
      const alpha = accum[i + 3]!;
      if (!alpha) continue;
      result[i] = accum[i]! / alpha;
      result[i + 1] = accum[i + 1]! / alpha;
      result[i + 2] = accum[i + 2]! / alpha;
      result[i + 3] = alpha;
    }
    return result;
  };
}
