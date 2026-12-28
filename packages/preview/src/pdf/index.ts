import type { PreviewAdapter } from "../types.js";
import { PdfPreview } from "./PdfPreview.js";

export { PdfPreview } from "./PdfPreview.js";

export const pdfAdapter: PreviewAdapter = {
  id: "pdf",
  label: "PDF",
  extensions: ["pdf"],
  mimeTypes: ["application/pdf"],
  component: PdfPreview,
};
