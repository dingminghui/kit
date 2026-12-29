import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.resolve(currentDir, "playground"),
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 5173,
  },
  resolve: {
    alias: {
      "@kit/preview/pdf": path.resolve(currentDir, "src/pdf/index.ts"),
      "@kit/preview/docx": path.resolve(currentDir, "src/docx/index.ts"),
      "@kit/preview/excel": path.resolve(currentDir, "src/excel/index.ts"),
      "@kit/preview/pptx": path.resolve(currentDir, "src/pptx/index.ts"),
      "@kit/preview/image": path.resolve(currentDir, "src/image/index.ts"),
      "@kit/preview": path.resolve(currentDir, "src/index.ts"),
    },
  },
});
