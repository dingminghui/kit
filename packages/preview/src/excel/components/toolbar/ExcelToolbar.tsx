import type { ExcelActionControlsProps } from "./ExcelActionControls.js";
import { ExcelActionControls } from "./ExcelActionControls.js";
import type { ExcelViewControlsProps } from "./ExcelViewControls.js";
import { ExcelViewControls } from "./ExcelViewControls.js";
import type { ExcelZoomControlsProps } from "./ExcelZoomControls.js";
import { ExcelZoomControls } from "./ExcelZoomControls.js";

export type ExcelToolbarProps = ExcelZoomControlsProps &
  ExcelViewControlsProps &
  ExcelActionControlsProps;

export function ExcelToolbar({
  container,
  zoom,
  onZoom,
  gridLines,
  wrap,
  onGridLines,
  onWrap,
  searchOpen,
  onToggleSearch,
  onDownload,
}: ExcelToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Excel 工具栏"
      className="relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-border bg-card p-1.5 text-sm text-foreground tabular-nums"
    >
      <div className="flex items-center gap-0.5 px-1">
        <ExcelZoomControls zoom={zoom} onZoom={onZoom} />
        <span className="mx-1 h-4 w-px bg-border" />
        <ExcelViewControls
          gridLines={gridLines}
          wrap={wrap}
          onGridLines={onGridLines}
          onWrap={onWrap}
        />
      </div>
      <ExcelActionControls
        container={container}
        searchOpen={searchOpen}
        onToggleSearch={onToggleSearch}
        onDownload={onDownload}
      />
    </div>
  );
}
