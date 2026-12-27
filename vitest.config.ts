import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,

    include: [
      "app/**/*.test.ts",
      "app/**/*.spec.ts",
      "lib/**/*.test.ts",
      "lib/**/*.spec.ts",
      "lib/**/__tests__/**/*.test.ts",
      "lib/**/__tests__/**/*.spec.ts",
      "tests/**/*.test.ts",
      "tests/**/*.spec.ts",
    ],

    setupFiles: ["./tests/setup.ts"],
    testTimeout: 10000,
  },

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"),
    },
  },
});
