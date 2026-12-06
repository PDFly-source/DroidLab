import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/DroidLab/",
  plugins: [react()],
  build: { sourcemap: false }
});