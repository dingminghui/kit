import type { PreviewAdapter } from "../types.js";
import { PptxPreview } from "./components/PptxPreview.js";

export const pptxAdapter: PreviewAdapter = {
  id: "pptx",
  label: "PPTX (.pptx)",
  extensions: ["pptx"],
  mimeTypes: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  component: PptxPreview,
};
