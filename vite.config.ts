import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileProtocol } from "./build/fileProtocol";

export default defineConfig({
  base: "./",
  plugins: [react(), fileProtocol()],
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
