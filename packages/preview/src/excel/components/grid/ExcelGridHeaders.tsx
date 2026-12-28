import { cn } from "../../../utils/cn.js";
import { columnLabel } from "../../utils/format.js";

const HEADER_CLASS =
  "absolute flex items-center justify-center border-r border-b border-border bg-muted text-xs font-medium text-muted-foreground tabular-nums";

interface RowHeaderProps {
  number: number;
  active: boolean;
  top: number;
  width: number;
  height: number;
}

export function ExcelRowHeader({ number, active, top, width, height }: RowHeaderProps) {
  return (
    <div
      role="rowheader"
      className={cn(HEADER_CLASS, "z-20", active && "bg-accent text-foreground")}
      style={{ left: 0, top, width, height }}
    >
      {number}
    </div>
  );
}

interface ColumnHeaderProps {
  number: number;
  active: boolean;
  left: number;
  width: number;
  height: number;
}

export function ExcelColumnHeader({ number, active, left, width, height }: ColumnHeaderProps) {
  return (
    <div
      role="columnheader"
      className={cn(HEADER_CLASS, "z-20", active && "bg-accent text-foreground")}
      style={{ top: 0, left, width, height }}
    >
      {columnLabel(number)}
    </div>
  );
}

interface CornerHeaderProps {
  width: number;
  height: number;
}

export function ExcelCornerHeader({ width, height }: CornerHeaderProps) {
  return <div aria-hidden className={cn(HEADER_CLASS, "z-30")} style={{ width, height }} />;
}
