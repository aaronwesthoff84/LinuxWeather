import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      include: ["src/data/**/*.ts", "src/services/**/*.ts", "src/utils/**/*.ts"],
      exclude: ["src/**/__fixtures__/**", "src/**/*.test.ts"],
    },
  },
});
