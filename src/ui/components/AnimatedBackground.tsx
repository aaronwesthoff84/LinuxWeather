import { useEffect, useRef } from "react";
import type { Scene } from "../../services/gradientService";

interface Props {
  scene: Scene;
  reducedMotion?: boolean;
}

interface CloudPuff {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  alpha: number;
  variant: number;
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

function createCloudSprite(
  width: number,
  height: number,
  topRgb: string,
  midRgb: string,
  bottomRgb: string,
  seed: number
): HTMLCanvasElement {
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const ctx = off.getContext("2d");
  if (!ctx) return off;

  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Build volumetric cloud bank with lit top puffs and shaded underside
  const puffs = 14;
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1);
    const px = width * (0.14 + t * 0.72) + (rand() - 0.5) * width * 0.14;
    const py =
      height * (0.38 + Math.sin(t * Math.PI) * -0.14) +
      (rand() - 0.45) * height * 0.22;
    const rx = width * (0.11 + rand() * 0.12);
    const ry = height * (0.22 + rand() * 0.18);
    const g = ctx.createRadialGradient(px, py - ry * 0.22, rx * 0.08, px, py, Math.max(rx, ry));
    g.addColorStop(0, `rgba(${topRgb}, 0.52)`);
    g.addColorStop(0.5, `rgba(${midRgb}, 0.30)`);
    g.addColorStop(1, `rgba(${bottomRgb}, 0)`);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }

  // Darker grounded base layer for dramatic iOS-style cloud depth
  for (let i = 0; i < 8; i++) {
    const px = width * (0.18 + (i / 7) * 0.64) + (rand() - 0.5) * width * 0.1;
    const py = height * (0.62 + (rand() - 0.5) * 0.1);
    const rx = width * (0.14 + rand() * 0.11);
    const ry = height * (0.16 + rand() * 0.1);
    const g = ctx.createRadialGradient(px, py, rx * 0.05, px, py, Math.max(rx, ry));
    g.addColorStop(0, `rgba(${bottomRgb}, 0.42)`);
    g.addColorStop(1, `rgba(${bottomRgb}, 0)`);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }

  return off;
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
    };
    sizeCanvas();

    const { bucket, isDay, particle } = scene;
    const hasClouds =
      bucket === "cloudy" ||
      bucket === "rain" ||
      bucket === "snow" ||
      bucket === "thunder" ||
      bucket === "fog";

    // Build cached volumetric cloud sprites matched to the current weather scene
    const cloudSprites: HTMLCanvasElement[] = [];
    if (hasClouds) {
      let top = "218, 226, 236";
      let mid = "140, 155, 174";
      let bot = "54, 66, 82";
      if (!isDay) {
        top = "92, 108, 134";
        mid = "46, 58, 78";
        bot = "18, 24, 36";
      } else if (bucket === "thunder") {
        top = "116, 126, 148";
        mid = "60, 68, 88";
        bot = "24, 30, 44";
      } else if (bucket === "rain") {
        top = "158, 172, 190";
        mid = "92, 108, 126";
        bot = "38, 50, 66";
      } else if (bucket === "snow") {
        top = "242, 247, 255";
        mid = "186, 202, 222";
        bot = "108, 126, 148";
      } else if (bucket === "fog") {
        top = "224, 230, 236";
        mid = "172, 182, 192";
        bot = "110, 120, 132";
      }
      cloudSprites.push(createCloudSprite(520, 210, top, mid, bot, 1337));
      cloudSprites.push(createCloudSprite(480, 190, top, mid, bot, 4242));
      cloudSprites.push(createCloudSprite(560, 220, top, mid, bot, 9001));
    } else if (isDay) {
      // Wispy high-altitude cirrus clouds for clear days
      cloudSprites.push(
        createCloudSprite(460, 140, "255,255,255", "225,240,255", "180,215,250", 777)
      );
    }

    const cloudCount =
      bucket === "cloudy" || bucket === "fog"
        ? 11
        : bucket === "rain" || bucket === "thunder" || bucket === "snow"
        ? 9
        : isDay
        ? 3
        : 0;

    const clouds: CloudPuff[] = Array.from({ length: cloudCount }, (_, i) => {
      const band = i / Math.max(1, cloudCount);
      const cw = w * (bucket === "fog" ? 0.9 + (i % 3) * 0.25 : 0.48 + ((i * 37) % 45) / 100);
      const ch = cw * (bucket === "fog" ? 0.34 : 0.42);
      const yPos =
        bucket === "fog"
          ? h * (0.08 + band * 0.82)
          : bucket === "clear"
          ? h * (0.04 + band * 0.32)
          : h * (-0.08 + band * 0.96);
      return {
        x: ((i * 293) % Math.max(1, Math.round(w + cw))) - cw * 0.5,
        y: yPos,
        w: cw,
        h: ch,
        speed:
          bucket === "thunder"
            ? 0.38 + (i % 4) * 0.14
            : bucket === "rain"
            ? 0.26 + (i % 3) * 0.12
            : bucket === "fog"
            ? 0.12 + (i % 3) * 0.06
            : 0.16 + (i % 4) * 0.08,
        alpha:
          bucket === "clear"
            ? 0.22
            : bucket === "fog"
            ? 0.46
            : bucket === "thunder"
            ? 0.82
            : bucket === "cloudy"
            ? 0.78
            : 0.68,
        variant: i % Math.max(1, cloudSprites.length),
      };
    });

    const stars: Star[] =
      !isDay && (bucket === "clear" || bucket === "cloudy")
        ? Array.from({ length: bucket === "clear" ? 130 : 32 }, (_, i) => ({
            x: Math.random() * w,
            y: Math.random() * h * 0.78,
            r: i % 9 === 0 ? 1.8 : i % 3 === 0 ? 1.2 : 0.8,
            phase: Math.random() * Math.PI * 2,
            speed: 0.015 + Math.random() * 0.025,
            baseAlpha: 0.35 + Math.random() * 0.55,
          }))
        : [];

    const isSnow = particle === "snow";
    const dropCount = particle === "none" ? 0 : isSnow ? 120 : bucket === "thunder" ? 210 : 165;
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

    let lightningAlpha = 0;
    let nextLightning = 180 + Math.floor(Math.random() * 240);

    const drawFrame = () => {
      ctx.clearRect(0, 0, w, h);

      // Clear day sun radiance & soft concentric atmospheric halo
      if (isDay && bucket === "clear") {
        const sunX = w * 0.8;
        const sunY = h * 0.14;
        const halo = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, Math.max(w, h) * 0.58);
        halo.addColorStop(0, "rgba(255, 250, 224, 0.82)");
        halo.addColorStop(0.08, "rgba(255, 232, 168, 0.48)");
        halo.addColorStop(0.24, "rgba(255, 220, 150, 0.16)");
        halo.addColorStop(0.55, "rgba(170, 215, 255, 0.06)");
        halo.addColorStop(1, "rgba(170, 215, 255, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        // Soft upper-left atmospheric bloom for glossy Apple Weather depth
        const ring = ctx.createRadialGradient(sunX, sunY, 60, sunX, sunY, 180);
        ring.addColorStop(0, "rgba(255,255,255,0)");
        ring.addColorStop(0.5, "rgba(255,248,210,0.09)");
        ring.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = ring;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 180, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cloudy / rain day subtle top sky break so clouds feel sunlit from above
      if (isDay && (bucket === "cloudy" || bucket === "rain")) {
        const breakGlow = ctx.createRadialGradient(w * 0.72, h * 0.04, 10, w * 0.72, h * 0.04, Math.max(w, h) * 0.52);
        breakGlow.addColorStop(0, "rgba(235, 242, 250, 0.28)");
        breakGlow.addColorStop(0.45, "rgba(210, 224, 240, 0.09)");
        breakGlow.addColorStop(1, "rgba(210, 224, 240, 0)");
        ctx.fillStyle = breakGlow;
        ctx.fillRect(0, 0, w, h);
      }

      // Night stars & soft moonlight bloom
      if (!isDay) {
        if (bucket === "clear" || bucket === "cloudy") {
          const moonGlow = ctx.createRadialGradient(w * 0.78, h * 0.14, 10, w * 0.78, h * 0.14, Math.max(w, h) * 0.42);
          moonGlow.addColorStop(0, bucket === "clear" ? "rgba(214, 228, 255, 0.24)" : "rgba(180, 200, 235, 0.12)");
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

      // Volumetric layered cloud banks
      if (cloudSprites.length > 0) {
        for (const c of clouds) {
          const sprite = cloudSprites[c.variant];
          if (!sprite) continue;
          ctx.globalAlpha = c.alpha;
          ctx.drawImage(sprite, c.x, c.y, c.w, c.h);
          if (!reducedMotion) {
            c.x += c.speed;
            if (c.x > w + 60) {
              c.x = -c.w - 40;
            }
          }
        }
        ctx.globalAlpha = 1;
      }

      // Lightning sheet flash for thunderstorms
      if (bucket === "thunder" && !reducedMotion) {
        if (frame >= nextLightning) {
          lightningAlpha = 0.26 + Math.random() * 0.16;
          nextLightning = frame + 200 + Math.floor(Math.random() * 320);
        }
        if (lightningAlpha > 0.01) {
          const flash = ctx.createRadialGradient(w * (0.25 + (frame % 3) * 0.22), h * 0.12, 10, w * 0.5, h * 0.22, Math.max(w, h) * 0.72);
          flash.addColorStop(0, `rgba(235, 245, 255, ${lightningAlpha.toFixed(3)})`);
          flash.addColorStop(1, "rgba(180, 205, 255, 0)");
          ctx.fillStyle = flash;
          ctx.fillRect(0, 0, w, h);
          lightningAlpha *= 0.84;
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
            ctx.strokeStyle = `rgba(198, 224, 255, ${(0.28 * d.depth).toFixed(2)})`;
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

      // Subtle lower horizon haze so cards sit comfortably against the sky
      const horizon = ctx.createLinearGradient(0, h * 0.65, 0, h);
      horizon.addColorStop(0, "rgba(255,255,255,0)");
      horizon.addColorStop(1, isDay ? "rgba(18, 28, 42, 0.22)" : "rgba(4, 8, 18, 0.28)");
      ctx.fillStyle = horizon;
      ctx.fillRect(0, h * 0.65, w, h * 0.35);

      frame++;
    };

    const render = () => {
      if (!running) return;
      drawFrame();
      rafRef.current = requestAnimationFrame(render);
    };

    // Always draw at least one atmospheric frame even with reducedMotion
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
