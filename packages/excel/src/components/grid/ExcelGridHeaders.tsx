import type { CSSProperties } from "react";
import { columnLabel } from "../../utils/format.js";

const header: CSSProperties = {
  position: "absolute",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 20,
  boxSizing: "border-box",
  background: "var(--excel-header, Canvas)",
  borderRight: "var(--excel-grid-line, 1px solid #d4d4d8)",
  borderBottom: "var(--excel-grid-line, 1px solid #d4d4d8)",
};
interface RowHeaderProps {
  number: number;
  active: boolean;
  top: number;
  width: number;
  height: number;
}

export function ExcelRowHeader({ number, active, top, width, height }: RowHeaderProps) {
  return (
    <div role="rowheader" data-active={active} style={{ ...header, left: 0, top, width, height }}>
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
      data-active={active}
      style={{ ...header, top: 0, left, width, height }}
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
  return (
    <div
      aria-hidden
      data-corner=""
      style={{ ...header, zIndex: 30, left: 0, top: 0, width, height }}
    />
  );
}
