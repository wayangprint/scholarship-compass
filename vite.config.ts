import { defineConfig } from "vitest/config";

export default defineConfig({
  // Project site on GitHub Pages: https://wayangprint.github.io/scholarship-compass/
  base: "/scholarship-compass/",
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
