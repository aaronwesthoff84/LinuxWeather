// ── SERVICE LAYER: condition + time → visual scene ──

import { bucketFor, type ConditionBucket } from "../data/weatherCodes";

export type Particle = "none" | "rain" | "snow";

export interface Scene {
  bucket: ConditionBucket;
  isDay: boolean;
  gradient: [string, string, string];
  particle: Particle;
  accent: string;
  /** Translucent glass card tint (rgba) layered with specular CSS sheen */
  surface: string;
}

const DAY: Record<ConditionBucket, Omit<Scene, "bucket" | "isDay">> = {
  clear: {
    gradient: ["#165ec6", "#3186df", "#72b8f2"],
    particle: "none",
    accent: "#ffd65a",
    surface: "rgba(24, 68, 128, 0.22)",
  },
  cloudy: {
    gradient: ["#3a6ea5", "#5a8ec0", "#89b0d4"],
    particle: "none",
    accent: "#e6edf5",
    surface: "rgba(32, 62, 98, 0.24)",
  },
  fog: {
    gradient: ["#4e5f72", "#67798c", "#445364"],
    particle: "none",
    accent: "#eef1f4",
    surface: "rgba(38, 52, 68, 0.25)",
  },
  rain: {
    gradient: ["#2c3b4e", "#435568", "#586b7e"],
    particle: "rain",
    accent: "#9fd0ff",
    surface: "rgba(26, 38, 52, 0.28)",
  },
  snow: {
    gradient: ["#59718c", "#7d96b0", "#a7bacd"],
    particle: "snow",
    accent: "#ffffff",
    surface: "rgba(38, 54, 72, 0.24)",
  },
  thunder: {
    gradient: ["#161e2e", "#2b3348", "#41495f"],
    particle: "rain",
    accent: "#ffe27a",
    surface: "rgba(18, 24, 38, 0.34)",
  },
};

const NIGHT: Record<ConditionBucket, Omit<Scene, "bucket" | "isDay">> = {
  clear: {
    gradient: ["#070f28", "#13244c", "#263867"],
    particle: "none",
    accent: "#cfd8ff",
    surface: "rgba(14, 24, 46, 0.32)",
  },
  cloudy: {
    gradient: ["#141c2c", "#253146", "#37445a"],
    particle: "none",
    accent: "#c5cede",
    surface: "rgba(18, 28, 44, 0.32)",
  },
  fog: {
    gradient: ["#1c232e", "#2e3744", "#46505d"],
    particle: "none",
    accent: "#dde2e8",
    surface: "rgba(22, 28, 40, 0.32)",
  },
  rain: {
    gradient: ["#0f1623", "#202b3a", "#334254"],
    particle: "rain",
    accent: "#8fc1ff",
    surface: "rgba(14, 22, 34, 0.35)",
  },
  snow: {
    gradient: ["#182436", "#2c3f55", "#4a6380"],
    particle: "snow",
    accent: "#ffffff",
    surface: "rgba(20, 30, 48, 0.32)",
  },
  thunder: {
    gradient: ["#0a0e17", "#1b2235", "#30384e"],
    particle: "rain",
    accent: "#ffe27a",
    surface: "rgba(12, 16, 28, 0.38)",
  },
};

export function sceneFor(weatherCode: number, isDay: boolean): Scene {
  const bucket = bucketFor(weatherCode);
  const base = (isDay ? DAY : NIGHT)[bucket];
  return { ...base, bucket, isDay };
}
