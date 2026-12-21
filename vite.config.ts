import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileProtocol } from "./build/fileProtocol";

export default defineConfig({
  base: "./",
  plugins: [react(), fileProtocol()],
  test: { setupFiles: ["src/test/setup.ts"] },
  build: {
    cssCodeSplit: false,
    rolldownOptions: {
      output: {
        format: "iife",
        codeSplitting: false,
      },
    },
  },
});
