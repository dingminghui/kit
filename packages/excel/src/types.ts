import type { CSSProperties, Ref } from "react";

export type PreviewSource = string | File | Blob | ArrayBuffer | Uint8Array;
export type ExcelStatus = "idle" | "loading" | "ready" | "error";
export interface ExcelSearchState {
  query: string;
  count: number;
  /** 从 0 开始，无命中时为 -1。 */
  activeIndex: number;
  status: "idle" | "searching" | "ready" | "error";
}
export interface ExcelViewerProps {
  source?: PreviewSource | null;
  fileName?: string;
  className?: string;
  style?: CSSProperties;
  viewerRef?: Ref<ExcelViewerHandle>;
  scale?: number;
  onStatusChange?: (status: ExcelStatus) => void;
  /** 进度取值 0 到 1，无法确定总大小时为 undefined。 */
  onLoadProgress?: (progress: number | undefined) => void;
  onLoadError?: (error: Error) => void;
  httpHeaders?: Record<string, string>;
  withCredentials?: boolean;
  searchQuery?: string;
  activeMatchIndex?: number;
  disableKeyboard?: boolean;
  onSearchStateChange?: (state: ExcelSearchState) => void;

  sheetIndex?: number;
  wrap?: boolean;
  gridLines?: boolean;
  selectedPosition?: Position;
  onSheetChange?: (index: number) => void;
  onSelectionChange?: (selection: ExcelSelectionInfo) => void;
  onCopy?: (text: string) => void;
  onLoadSuccess?: (info: { sheets: ExcelSheetMeta[]; format: Workbook["format"] }) => void;
}
export interface ExcelViewerHandle {
  download(fileName?: string): void;
  reload(): void;
  searchNext(): void;
  searchPrev(): void;
  goToMatch(index: number): void;
  /** 通过 onSearchStateChange 请求清空，宿主需同步更新 searchQuery。 */
  clearSearch(): void;

  selectSheet(index: number): void;
  selectCell(position: Position): void;
  copySelection(): Promise<void>;
}
export interface ExcelSheetMeta {
  index: number;
  name: string;
  rowCount: number;
  columnCount: number;
  frozenRows: number;
  frozenColumns: number;
}
export interface ExcelSelectionInfo {
  position: Position;
  address: string;
  cell: Cell | undefined;
  value: string;
  formula: string | undefined;
}
/** 可见行列的索引从 0 开始，地址仍按原工作表编号计算。 */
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
