import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Two pages: the game and debug mode. Players never download the debug code.
  build: { rolldownOptions: { input: ["index.html", "debug.html"] } },
});
