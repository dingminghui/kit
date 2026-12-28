import type { PreviewAdapter } from "../types.js";
import { ExcelPreview } from "./ExcelPreview.js";

export { ExcelPreview } from "./ExcelPreview.js";

export const excelAdapter: PreviewAdapter = {
  id: "excel",
  label: "Excel (.xlsx / .csv)",
  extensions: ["xlsx", "csv"],
  mimeTypes: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "text/csv"],
  component: ExcelPreview,
};
