// ── SERVICE LAYER: condition + time → visual scene ──

import { bucketFor, type ConditionBucket } from "../data/weatherCodes";

export type Particle = "none" | "rain" | "snow";

export interface Scene {
  bucket: ConditionBucket;
  isDay: boolean;
  gradient: [string, string, string];
  particle: Particle;
  accent: string;
  /** Dark-tinted translucent frosted-glass card surface (rgba) */
  surface: string;
}

const DAY: Record<ConditionBucket, Omit<Scene, "bucket" | "isDay">> = {
  clear: {
    gradient: ["#135cc5", "#2d83df", "#6bb3f0"],
    particle: "none",
    accent: "#ffd65a",
    surface: "rgba(22, 62, 114, 0.28)",
  },
  cloudy: {
    gradient: ["#516072", "#617284", "#465566"],
    particle: "none",
    accent: "#e6edf5",
    surface: "rgba(42, 56, 72, 0.34)",
  },
  fog: {
    gradient: ["#687582", "#838f9b", "#5d6975"],
    particle: "none",
    accent: "#eef1f4",
    surface: "rgba(48, 58, 68, 0.34)",
  },
  rain: {
    gradient: ["#2c3a4c", "#3f5063", "#536578"],
    particle: "rain",
    accent: "#9fd0ff",
    surface: "rgba(28, 40, 54, 0.38)",
  },
  snow: {
    gradient: ["#586f8a", "#7890aa", "#a0b3c7"],
    particle: "snow",
    accent: "#ffffff",
    surface: "rgba(40, 56, 74, 0.34)",
  },
  thunder: {
    gradient: ["#181f2e", "#2b3246", "#3f465c"],
    particle: "rain",
    accent: "#ffe27a",
    surface: "rgba(18, 24, 38, 0.44)",
  },
};

const NIGHT: Record<ConditionBucket, Omit<Scene, "bucket" | "isDay">> = {
  clear: {
    gradient: ["#070f28", "#13234a", "#253663"],
    particle: "none",
    accent: "#cfd8ff",
    surface: "rgba(14, 22, 42, 0.42)",
  },
  cloudy: {
    gradient: ["#141c2c", "#232e42", "#344156"],
    particle: "none",
    accent: "#c5cede",
    surface: "rgba(18, 26, 40, 0.42)",
  },
  fog: {
    gradient: ["#1c232d", "#2c3541", "#424c58"],
    particle: "none",
    accent: "#dde2e8",
    surface: "rgba(20, 26, 36, 0.42)",
  },
  rain: {
    gradient: ["#0f1622", "#1f2a38", "#313f50"],
    particle: "rain",
    accent: "#8fc1ff",
    surface: "rgba(14, 20, 32, 0.45)",
  },
  snow: {
    gradient: ["#172232", "#2b3d52", "#475f7b"],
    particle: "snow",
    accent: "#ffffff",
    surface: "rgba(18, 28, 44, 0.42)",
  },
  thunder: {
    gradient: ["#0b0e16", "#1b2133", "#2e354a"],
    particle: "rain",
    accent: "#ffe27a",
    surface: "rgba(12, 16, 26, 0.48)",
  },
};

export function sceneFor(weatherCode: number, isDay: boolean): Scene {
  const bucket = bucketFor(weatherCode);
  const base = (isDay ? DAY : NIGHT)[bucket];
  return { ...base, bucket, isDay };
}
