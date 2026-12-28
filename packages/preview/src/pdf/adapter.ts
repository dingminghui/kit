import type { PreviewAdapter } from "../types.js";
import { PdfPreview } from "./components/PdfPreview.js";

/** PDF 格式预览适配器，可直接注册到 `<FilePreview adapters={[pdfAdapter]} />` */
export const pdfAdapter: PreviewAdapter = {
  id: "pdf",
  label: "PDF",
  extensions: ["pdf"],
  mimeTypes: ["application/pdf"],
  component: PdfPreview,
};
