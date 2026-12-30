import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts" },
  format: ["esm"],
  dts: true,
  clean: true,
  external: [
    "react",
    "react-dom",
    /^(jszip|pptxtojson|pptxgenjs|echarts|katex|@xmldom\/xmldom|@tiptap\/[^/]+|dompurify|zustand|zundo|immer|react-moveable|react-selecto)(\/|$)/,
  ],
});
