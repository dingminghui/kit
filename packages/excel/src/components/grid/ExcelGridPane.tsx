import type { CSSProperties, ReactNode } from "react";
import type { SheetImage } from "../../types.js";
import { ExcelCornerHeader } from "./ExcelGridHeaders.js";
import { ExcelImagesLayer } from "./ExcelImagesLayer.js";

export interface GridPaneBucket {
  cells: ReactNode[];
  images: SheetImage[];
  headers: ReactNode[];
}

export const paneStyles: CSSProperties[] = [
  { position: "relative" },
  { position: "sticky", left: 0, width: 0 },
  { position: "sticky", top: 0 },
  { position: "sticky", top: 0, left: 0, width: 0 },
];
interface GridPaneProps {
  index: number;
  bucket: GridPaneBucket;
  x: number[];
  y: number[];
  scale: number;
}

export function ExcelGridPane({ index, bucket, x, y, scale }: GridPaneProps) {
  return (
    <div data-pane={index} style={{ ...paneStyles[index], height: 0, zIndex: index }}>
      {bucket.cells}
      <ExcelImagesLayer images={bucket.images} x={x} y={y} scale={scale} />
      {bucket.headers}
      {index === 3 && <ExcelCornerHeader width={x[0]} height={y[0]} />}
    </div>
  );
}
