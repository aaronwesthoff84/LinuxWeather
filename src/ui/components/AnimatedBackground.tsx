import { useEffect, useRef } from "react";
import type { Scene } from "../../services/gradientService";

interface Props {
  scene: Scene;
  reducedMotion?: boolean;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  baseAlpha: number;
}

interface Drop {
  x: number;
  y: number;
  len: number;
  speed: number;
  drift: number;
  depth: number;
  phase: number;
}

/** Smooth 0..1 deterministic hash for tileable 2D value noise. */
function hash2(ix: number, iy: number, periodX: number, seed: number): number {
  const wx = ((ix % periodX) + periodX) % periodX;
  let n = wx * 374761393 + iy * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  n = n ^ (n >> 16);
  return (n >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function tileableNoise(
  x: number,
  y: number,
  periodX: number,
  seed: number
): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const v00 = hash2(x0, y0, periodX, seed);
  const v10 = hash2(x0 + 1, y0, periodX, seed);
  const v01 = hash2(x0, y0 + 1, periodX, seed);
  const v11 = hash2(x0 + 1, y0 + 1, periodX, seed);
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

function fbmTileable(
  u: number,
  v: number,
  baseFreqX: number,
  baseFreqY: number,
  octaves: number,
  seed: number
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;
  for (let i = 0; i < octaves; i++) {
    sum += tileableNoise(u * fx, v * fy, fx, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

interface CloudPalette {
  lit: [number, number, number];
  shadow: [number, number, number];
  coverage: number;
  softness: number;
  alpha: number;
}

/**
 * Generates a horizontally seamless procedural fBm cloud sheet with directional
 * sunlit-top / shaded-underside lighting. Zero hard circle edges or seams.
 */
function buildCloudLayer(
  width: number,
  height: number,
  palette: CloudPalette,
  seed: number
): HTMLCanvasElement {
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const ctx = off.getContext("2d");
  if (!ctx) return off;

  const img = ctx.createImageData(width, height);
  const data = img.data;
  const { lit, shadow, coverage, softness, alpha } = palette;
  const lo = coverage;
  const hi = Math.min(0.99, coverage + softness);
  const range = Math.max(0.01, hi - lo);

  for (let y = 0; y < height; y++) {
    const v = y / height;
    // Gentle vertical fade so cloud mass sits naturally in the sky
    const vMask = Math.sin(Math.min(1, v * 1.15) * Math.PI);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const n = fbmTileable(u, v, 4, 3, 5, seed);
      const nUp = fbmTileable(u, v - 0.028, 4, 3, 4, seed);
      const raw = (n - lo) / range;
      const density = Math.min(1, Math.max(0, raw)) * (0.35 + 0.65 * vMask);
      // Directional light: brighter where cloud density decreases upward
      const light = Math.min(1, Math.max(0, 0.56 + (n - nUp) * 3.8 + (1 - v) * 0.16));

      const r = shadow[0] + (lit[0] - shadow[0]) * light;
      const g = shadow[1] + (lit[1] - shadow[1]) * light;
      const b = shadow[2] + (lit[2] - shadow[2]) * light;
      const a = Math.min(1, Math.max(0, density * density * alpha));

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(r);
      data[idx + 1] = Math.round(g);
      data[idx + 2] = Math.round(b);
      data[idx + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return off;
}

interface LightningBolt {
  main: Array<[number, number]>;
  branches: Array<Array<[number, number]>>;
  originX: number;
}

function buildBolt(startX: number, startY: number, endY: number): LightningBolt {
  const segments = 11;
  const dy = (endY - startY) / segments;
  const main: Array<[number, number]> = [[startX, startY]];
  let x = startX;
  let y = startY;

  for (let i = 1; i <= segments; i++) {
    x += (Math.random() - 0.5) * 44;
    y += dy * (0.85 + Math.random() * 0.3);
    main.push([x, y]);
  }

  const branches: Array<Array<[number, number]>> = [];
  const branchCount = Math.random() > 0.4 ? 2 : 1;
  for (let b = 0; b < branchCount; b++) {
    const startIdx = 2 + Math.floor(Math.random() * Math.max(1, segments - 5));
    const anchor = main[startIdx];
    if (!anchor) continue;
    const pts: Array<[number, number]> = [[anchor[0], anchor[1]]];
    const dir = Math.random() > 0.5 ? 1 : -1;
    let bx = anchor[0];
    let by = anchor[1];
    const steps = 3 + Math.floor(Math.random() * 2);
    for (let s = 1; s <= steps; s++) {
      bx += dir * (12 + Math.random() * 20);
      by += dy * (0.7 + Math.random() * 0.5);
      pts.push([bx, by]);
    }
    branches.push(pts);
  }

  return { main, branches, originX: startX };
}

function drawPolyline(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>) {
  if (pts.length < 2) return;
  const first = pts[0];
  if (!first) return;
  ctx.beginPath();
  ctx.moveTo(first[0], first[1]);
  for (let i = 1; i < pts.length; i++) {
    const pt = pts[i];
    if (pt) ctx.lineTo(pt[0], pt[1]);
  }
  ctx.stroke();
}

export function AnimatedBackground({ scene, reducedMotion = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);

  const gradientCss = `linear-gradient(180deg, ${scene.gradient[0]} 0%, ${scene.gradient[1]} 52%, ${scene.gradient[2]} 100%)`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let running = !document.hidden && !reducedMotion;
    let frame = 0;

    const sizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
    };
    sizeCanvas();

    const { bucket, isDay, particle } = scene;

    // Build two seamless tileable fBm cloud textures matched to condition & time
    let pal1: CloudPalette | null = null;
    let pal2: CloudPalette | null = null;

    if (bucket === "cloudy") {
      pal1 = isDay
        ? { lit: [250, 253, 255], shadow: [78, 98, 124], coverage: 0.43, softness: 0.32, alpha: 0.94 }
        : { lit: [108, 122, 146], shadow: [20, 28, 42], coverage: 0.36, softness: 0.44, alpha: 0.9 };
      pal2 = isDay
        ? { lit: [255, 255, 255], shadow: [108, 126, 150], coverage: 0.5, softness: 0.28, alpha: 0.8 }
        : { lit: [128, 144, 170], shadow: [28, 38, 56], coverage: 0.46, softness: 0.4, alpha: 0.68 };
    } else if (bucket === "rain") {
      pal1 = isDay
        ? { lit: [164, 178, 194], shadow: [38, 50, 66], coverage: 0.3, softness: 0.42, alpha: 0.92 }
        : { lit: [76, 92, 114], shadow: [14, 20, 32], coverage: 0.32, softness: 0.42, alpha: 0.92 };
      pal2 = isDay
        ? { lit: [192, 206, 222], shadow: [54, 68, 84], coverage: 0.46, softness: 0.38, alpha: 0.62 }
        : { lit: [92, 108, 132], shadow: [20, 28, 42], coverage: 0.48, softness: 0.38, alpha: 0.58 };
    } else if (bucket === "thunder") {
      pal1 = { lit: [112, 124, 146], shadow: [18, 24, 36], coverage: 0.28, softness: 0.42, alpha: 0.94 };
      pal2 = { lit: [138, 150, 174], shadow: [28, 34, 52], coverage: 0.44, softness: 0.4, alpha: 0.66 };
    } else if (bucket === "snow") {
      pal1 = isDay
        ? { lit: [244, 248, 255], shadow: [118, 136, 158], coverage: 0.34, softness: 0.44, alpha: 0.88 }
        : { lit: [122, 140, 166], shadow: [26, 38, 56], coverage: 0.36, softness: 0.44, alpha: 0.86 };
      pal2 = isDay
        ? { lit: [255, 255, 255], shadow: [152, 170, 192], coverage: 0.48, softness: 0.38, alpha: 0.58 }
        : { lit: [146, 166, 192], shadow: [36, 52, 74], coverage: 0.5, softness: 0.38, alpha: 0.54 };
    } else if (bucket === "fog") {
      pal1 = isDay
        ? { lit: [232, 238, 246], shadow: [66, 78, 94], coverage: 0.34, softness: 0.42, alpha: 0.92 }
        : { lit: [108, 118, 132], shadow: [30, 38, 48], coverage: 0.34, softness: 0.48, alpha: 0.76 };
      pal2 = isDay
        ? { lit: [244, 248, 252], shadow: [86, 100, 118], coverage: 0.44, softness: 0.4, alpha: 0.72 }
        : { lit: [126, 138, 152], shadow: [38, 48, 60], coverage: 0.46, softness: 0.44, alpha: 0.54 };
    } else if (isDay) {
      // Clear day delicate high-altitude cirrus wisps
      pal1 = { lit: [255, 255, 255], shadow: [188, 218, 250], coverage: 0.52, softness: 0.36, alpha: 0.42 };
    }

    const layer1 = pal1 ? buildCloudLayer(256, 144, pal1, 17) : null;
    const layer2 = pal2 ? buildCloudLayer(256, 144, pal2, 73) : null;

    const stars: Star[] =
      !isDay && (bucket === "clear" || bucket === "cloudy")
        ? Array.from({ length: bucket === "clear" ? 130 : 28 }, (_, i) => ({
            x: Math.random() * w,
            y: Math.random() * h * 0.78,
            r: i % 9 === 0 ? 1.8 : i % 3 === 0 ? 1.2 : 0.8,
            phase: Math.random() * Math.PI * 2,
            speed: 0.015 + Math.random() * 0.025,
            baseAlpha: 0.32 + Math.random() * 0.55,
          }))
        : [];

    const isSnow = particle === "snow";
    const dropCount =
      particle === "none" ? 0 : isSnow ? 120 : bucket === "thunder" ? 210 : 165;
    const drops: Drop[] = Array.from({ length: dropCount }, () => {
      const depth = 0.45 + Math.random() * 0.85;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        len: isSnow ? 1.6 + depth * 2.8 : 11 + depth * 15,
        speed: isSnow ? 0.45 + depth * 0.9 : 8 + depth * 9,
        drift: isSnow ? -0.35 + Math.random() * 0.7 : -1.1 - depth * 0.7,
        depth,
        phase: Math.random() * Math.PI * 2,
      };
    });

    let offset1 = 0;
    let offset2 = w * 0.35;
    let lightningAlpha = 0;
    let nextLightning = 180 + Math.floor(Math.random() * 240);
    let activeBolt: LightningBolt | null = null;

    const drawTiled = (img: HTMLCanvasElement, ox: number, y: number, drawH: number) => {
      const tileW = Math.max(w, 1280);
      const x = -(((ox % tileW) + tileW) % tileW);
      ctx.drawImage(img, x, y, tileW, drawH);
      ctx.drawImage(img, x + tileW, y, tileW, drawH);
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, w, h);

      // Clear day sun radiance & soft halo
      if (isDay && bucket === "clear") {
        const sunX = w * 0.78;
        const sunY = h * 0.14;
        const halo = ctx.createRadialGradient(
          sunX,
          sunY,
          12,
          sunX,
          sunY,
          Math.max(w, h) * 0.58
        );
        halo.addColorStop(0, "rgba(255, 250, 224, 0.82)");
        halo.addColorStop(0.08, "rgba(255, 232, 168, 0.46)");
        halo.addColorStop(0.24, "rgba(255, 220, 150, 0.16)");
        halo.addColorStop(0.55, "rgba(170, 215, 255, 0.06)");
        halo.addColorStop(1, "rgba(170, 215, 255, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle sunlit upper sky break for overcast / rain days
      if (isDay && (bucket === "cloudy" || bucket === "rain")) {
        const breakGlow = ctx.createRadialGradient(
          w * 0.68,
          h * 0.02,
          10,
          w * 0.68,
          h * 0.02,
          Math.max(w, h) * 0.56
        );
        breakGlow.addColorStop(0, "rgba(235, 244, 252, 0.34)");
        breakGlow.addColorStop(0.45, "rgba(206, 222, 238, 0.12)");
        breakGlow.addColorStop(1, "rgba(206, 222, 238, 0)");
        ctx.fillStyle = breakGlow;
        ctx.fillRect(0, 0, w, h);
      }

      // Night stars & soft moonlight bloom
      if (!isDay) {
        if (bucket === "clear" || bucket === "cloudy") {
          const moonGlow = ctx.createRadialGradient(
            w * 0.78,
            h * 0.14,
            10,
            w * 0.78,
            h * 0.14,
            Math.max(w, h) * 0.42
          );
          moonGlow.addColorStop(
            0,
            bucket === "clear"
              ? "rgba(214, 228, 255, 0.24)"
              : "rgba(180, 200, 235, 0.14)"
          );
          moonGlow.addColorStop(0.5, "rgba(120, 150, 220, 0.06)");
          moonGlow.addColorStop(1, "rgba(120, 150, 220, 0)");
          ctx.fillStyle = moonGlow;
          ctx.fillRect(0, 0, w, h);
        }
        for (const st of stars) {
          const twinkle = reducedMotion
            ? 1
            : 0.55 + 0.45 * Math.sin(frame * st.speed + st.phase);
          ctx.fillStyle = `rgba(235, 242, 255, ${(st.baseAlpha * twinkle).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Seamless parallax fBm cloud layers
      if (layer1) {
        drawTiled(layer1, offset1, 0, h);
        if (!reducedMotion) offset1 += bucket === "thunder" ? 0.34 : 0.14;
      }
      if (layer2) {
        drawTiled(layer2, offset2, 0, h * 0.92);
        if (!reducedMotion) offset2 += bucket === "thunder" ? 0.52 : 0.24;
      }

      // Subtle lightning sheet flash + branching bolt for thunderstorms
      if (bucket === "thunder" && !reducedMotion) {
        if (frame >= nextLightning) {
          lightningAlpha = 0.24 + Math.random() * 0.16;
          nextLightning = frame + 200 + Math.floor(Math.random() * 320);
          activeBolt = buildBolt(
            w * (0.2 + Math.random() * 0.6),
            h * 0.04,
            h * (0.48 + Math.random() * 0.22)
          );
        }
        if (lightningAlpha > 0.01) {
          const flashX = activeBolt ? activeBolt.originX : w * 0.5;
          const flash = ctx.createRadialGradient(
            flashX,
            h * 0.12,
            10,
            flashX,
            h * 0.22,
            Math.max(w, h) * 0.72
          );
          flash.addColorStop(0, `rgba(235, 245, 255, ${lightningAlpha.toFixed(3)})`);
          flash.addColorStop(1, "rgba(180, 205, 255, 0)");
          ctx.fillStyle = flash;
          ctx.fillRect(0, 0, w, h);

          if (activeBolt) {
            const boltA = Math.min(1, lightningAlpha * 3.1);
            ctx.save();
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            // Outer blue-white bloom
            ctx.strokeStyle = `rgba(145, 195, 255, ${(boltA * 0.34).toFixed(3)})`;
            ctx.lineWidth = 7;
            drawPolyline(ctx, activeBolt.main);
            ctx.lineWidth = 4;
            for (const br of activeBolt.branches) drawPolyline(ctx, br);
            // Mid pale cyan glow
            ctx.strokeStyle = `rgba(210, 232, 255, ${(boltA * 0.68).toFixed(3)})`;
            ctx.lineWidth = 2.8;
            drawPolyline(ctx, activeBolt.main);
            ctx.lineWidth = 1.6;
            for (const br of activeBolt.branches) drawPolyline(ctx, br);
            // Crisp white core
            ctx.strokeStyle = `rgba(255, 255, 255, ${(boltA * 0.95).toFixed(3)})`;
            ctx.lineWidth = 1.3;
            drawPolyline(ctx, activeBolt.main);
            ctx.lineWidth = 0.85;
            for (const br of activeBolt.branches) drawPolyline(ctx, br);
            ctx.restore();
          }

          lightningAlpha *= 0.84;
          if (lightningAlpha <= 0.01) activeBolt = null;
        }
      }

      // Rain / snow particles
      if (drops.length > 0) {
        for (const d of drops) {
          if (isSnow) {
            const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.len);
            g.addColorStop(0, `rgba(255, 255, 255, ${(0.72 * d.depth).toFixed(2)})`);
            g.addColorStop(1, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.len, 0, Math.PI * 2);
            ctx.fill();
            if (!reducedMotion) {
              d.y += d.speed;
              d.x += d.drift + Math.sin(frame * 0.02 + d.phase) * 0.35;
            }
          } else {
            ctx.strokeStyle = `rgba(202, 226, 255, ${(0.28 * d.depth).toFixed(2)})`;
            ctx.lineWidth = d.depth > 1 ? 1.4 : 0.9;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x + d.drift * 1.4, d.y + d.len);
            ctx.stroke();
            if (!reducedMotion) {
              d.y += d.speed;
              d.x += d.drift;
            }
          }
          if (!reducedMotion && d.y > h + 24) {
            d.y = -24;
            d.x = Math.random() * (w + 120) - 40;
          }
          if (!reducedMotion && d.x < -60) {
            d.x = w + 20;
          }
        }
      }

      // Gentle lower horizon depth gradient so glass cards pop cleanly
      const horizon = ctx.createLinearGradient(0, h * 0.62, 0, h);
      horizon.addColorStop(0, "rgba(255,255,255,0)");
      horizon.addColorStop(
        1,
        isDay ? "rgba(18, 28, 42, 0.24)" : "rgba(4, 8, 18, 0.3)"
      );
      ctx.fillStyle = horizon;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);

      frame++;
    };

    const render = () => {
      if (!running) return;
      drawFrame();
      rafRef.current = requestAnimationFrame(render);
    };

    // Always draw one rich static frame even with reducedMotion
    drawFrame();

    const onVisibility = () => {
      if (reducedMotion) return;
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(rafRef.current);
      } else if (!running) {
        running = true;
        render();
      }
    };

    let dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    const onDprChange = () => {
      sizeCanvas();
      drawFrame();
      dprQuery.removeEventListener("change", onDprChange);
      dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      dprQuery.addEventListener("change", onDprChange);
    };

    const onResize = () => {
      sizeCanvas();
      drawFrame();
    };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    dprQuery.addEventListener("change", onDprChange);

    if (running) render();

    return () => {
      running = false;
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      dprQuery.removeEventListener("change", onDprChange);
    };
  }, [scene, reducedMotion]);

  return (
    <div className="animated-bg-container">
      <div className="bg-gradient bg-layer" style={{ background: gradientCss }} />
      <canvas className="bg-canvas bg-layer" ref={canvasRef} />
    </div>
  );
}
