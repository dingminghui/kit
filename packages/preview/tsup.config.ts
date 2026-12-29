import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "pdf/index": "src/pdf/index.ts",
    "docx/index": "src/docx/index.ts",
    "excel/index": "src/excel/index.ts",
    "pptx/index": "src/pptx/index.ts",
    "image/index": "src/image/index.ts",
  },
  format: ["esm"],
  dts: true,
  clean: true,
  external: [
    "react",
    "react-dom",
    "lucide-react",
    "clsx",
    "tailwind-merge",
    /^(@tanstack\/react-virtual|react-pdf|pdfjs-dist|docx-preview|jszip|exceljs|ssf|pptxtojson|pptxgenjs|@tiptap\/[^/]+|@dnd-kit\/[^/]+|dompurify|@radix-ui\/[^/]+|zustand|zundo|immer|react-moveable|react-selecto)(\/|$)/,
  ],
});
