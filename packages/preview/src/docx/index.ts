import type { PreviewAdapter } from "../types.js";
import { DocxPreview } from "./DocxPreview.js";

export { DocxPreview } from "./DocxPreview.js";

export const docxAdapter: PreviewAdapter = {
  id: "docx",
  label: "Word (.docx)",
  extensions: ["docx"],
  mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  component: DocxPreview,
};
