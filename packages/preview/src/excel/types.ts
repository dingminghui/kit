import type { CSSProperties } from "react";
import type { PreviewRendererProps } from "../types.js";

export interface ExcelPreviewProps extends PreviewRendererProps {
  className?: string;
  showToolbar?: boolean;
  defaultScale?: number;
  httpHeaders?: Record<string, string>;
  withCredentials?: boolean;
  onLoadSuccess?: (info: { numSheets: number }) => void;
  onLoadError?: (error: Error) => void;
  onSheetChange?: (index: number) => void;
}

export interface ExcelSearchState {
  query: string;
  count: number;
  status: string;
  changeQuery: (query: string) => void;
  goToPrevMatch: () => void;
  goToNextMatch: () => void;
}

export interface Position {
  row: number;
  col: number;
}
export type CellStyle = CSSProperties;
export interface Cell extends Position {
  text: string;
  formula?: string;
  href?: string;
  runs?: { text: string; style: CellStyle }[];
  style?: CellStyle;
  rowSpan: number;
  colSpan: number;
}
export interface Row {
  number: number;
  height: number;
  cells: Map<number, Cell>;
}
export interface Column {
  number: number;
  width: number;
}
export interface ImageAnchor extends Position {
  x: number;
  y: number;
}
export interface SheetImage {
  url: string;
  start: ImageAnchor;
  end?: ImageAnchor;
  size?: { width: number; height: number };
}
export interface Sheet {
  name: string;
  rows: Row[];
  columns: Column[];
  images: SheetImage[];
  frozenRows: number;
  frozenColumns: number;
}
export interface Workbook {
  sheets: Sheet[];
  format: "xlsx" | "csv";
  revoke: () => void;
}
