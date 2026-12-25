// ── SERVICE LAYER: condition + time → visual scene ──

import { bucketFor, type ConditionBucket } from "../data/weatherCodes";

export type Particle = "none" | "rain" | "snow";

export interface Scene {
  bucket: ConditionBucket;
  isDay: boolean;
  gradient: [string, string, string];
  particle: Particle;
  accent: string;
  /** Translucent Apple-style liquid glass card tint (rgba) */
  surface: string;
}

const DAY: Record<ConditionBucket, Omit<Scene, "bucket" | "isDay">> = {
  clear: {
    gradient: ["#165ec6", "#3186df", "#72b8f2"],
    particle: "none",
    accent: "#ffd65a",
    surface: "rgba(17, 43, 72, 0.38)",
  },
  cloudy: {
    gradient: ["#3a6ea5", "#5a8ec0", "#89b0d4"],
    particle: "none",
    accent: "#e6edf5",
    surface: "rgba(17, 43, 72, 0.38)",
  },
  fog: {
    gradient: ["#4e5f72", "#67798c", "#445364"],
    particle: "none",
    accent: "#eef1f4",
    surface: "rgba(17, 43, 72, 0.38)",
  },
  rain: {
    gradient: ["#2c3b4e", "#435568", "#586b7e"],
    particle: "rain",
    accent: "#9fd0ff",
    surface: "rgba(17, 43, 72, 0.38)",
  },
  snow: {
    gradient: ["#59718c", "#7d96b0", "#a7bacd"],
    particle: "snow",
    accent: "#ffffff",
    surface: "rgba(17, 43, 72, 0.38)",
  },
  thunder: {
    gradient: ["#161e2e", "#2b3348", "#41495f"],
    particle: "rain",
    accent: "#ffe27a",
    surface: "rgba(17, 43, 72, 0.38)",
  },
};

const NIGHT: Record<ConditionBucket, Omit<Scene, "bucket" | "isDay">> = {
  clear: {
    gradient: ["#060719", "#191d39", "#354a70"],
    particle: "none",
    accent: "#cfd8ff",
    surface: "rgba(81, 94, 137, 0.19)",
  },
  cloudy: {
    gradient: ["#141c2c", "#253146", "#37445a"],
    particle: "none",
    accent: "#c5cede",
    surface: "rgba(81, 94, 137, 0.19)",
  },
  fog: {
    gradient: ["#1c232e", "#2e3744", "#46505d"],
    particle: "none",
    accent: "#dde2e8",
    surface: "rgba(81, 94, 137, 0.19)",
  },
  rain: {
    gradient: ["#0f1623", "#202b3a", "#334254"],
    particle: "rain",
    accent: "#8fc1ff",
    surface: "rgba(81, 94, 137, 0.19)",
  },
  snow: {
    gradient: ["#182436", "#2c3f55", "#4a6380"],
    particle: "snow",
    accent: "#ffffff",
    surface: "rgba(81, 94, 137, 0.19)",
  },
  thunder: {
    gradient: ["#0a0e17", "#1b2235", "#30384e"],
    particle: "rain",
    accent: "#ffe27a",
    surface: "rgba(81, 94, 137, 0.19)",
  },
};

export function sceneFor(weatherCode: number, isDay: boolean): Scene {
  const bucket = bucketFor(weatherCode);
  const base = (isDay ? DAY : NIGHT)[bucket];
  return { ...base, bucket, isDay };
}
