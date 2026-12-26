import { defineConfig } from "vitest/config";

export default defineConfig({
  // One file at a time, because they share the stand-in for Claude.
  test: {
    include: ["**/*.emulator.test.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
