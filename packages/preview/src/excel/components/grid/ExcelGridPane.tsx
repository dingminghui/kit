import type { ReactNode } from "react";
import type { SheetImage } from "../../types.js";
import { ExcelCornerHeader } from "./ExcelGridHeaders.js";
import { ExcelImagesLayer } from "./ExcelImagesLayer.js";

export interface GridPaneBucket {
  cells: ReactNode[];
  images: SheetImage[];
  headers: ReactNode[];
}

export const PANE_LAYER_CLASSES = [
  "relative z-0 h-0",
  "sticky left-0 z-10 h-0 w-0",
  "sticky top-0 z-20 h-0",
  "sticky top-0 left-0 z-30 h-0 w-0",
] as const;

interface GridPaneProps {
  index: number;
  bucket: GridPaneBucket;
  x: number[];
  y: number[];
  scale: number;
}

export function ExcelGridPane({ index, bucket, x, y, scale }: GridPaneProps) {
  return (
    <div className={PANE_LAYER_CLASSES[index]}>
      {bucket.cells}
      <ExcelImagesLayer images={bucket.images} x={x} y={y} scale={scale} />
      {bucket.headers}
      {index === 3 && <ExcelCornerHeader width={x[0]} height={y[0]} />}
    </div>
  );
}
