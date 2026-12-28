import { PdfActionControls, type PdfActionControlsProps } from "./PdfActionControls.js";
import { PdfPageNavigator, type PdfPageNavigatorProps } from "./PdfPageNavigator.js";
import { PdfViewControls, type PdfViewControlsProps } from "./PdfViewControls.js";

export type PdfToolbarProps = PdfPageNavigatorProps & PdfViewControlsProps & PdfActionControlsProps;

export function PdfToolbar({
  container,
  sidebarOpen,
  onToggleSidebar,
  searchOpen,
  onToggleSearch,
  page,
  numPages,
  viewMode,
  fitMode,
  scale,
  minScale,
  maxScale,
  scaleStep,
  onNavigate,
  onViewMode,
  onFit,
  onZoom,
  onRotate,
  onDownload,
}: PdfToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="PDF 工具栏"
      className="relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card p-1.5 text-sm text-foreground tabular-nums"
    >
      <PdfPageNavigator
        sidebarOpen={sidebarOpen}
        onToggleSidebar={onToggleSidebar}
        page={page}
        numPages={numPages}
        onNavigate={onNavigate}
      />
      <PdfViewControls
        container={container}
        viewMode={viewMode}
        fitMode={fitMode}
        scale={scale}
        minScale={minScale}
        maxScale={maxScale}
        scaleStep={scaleStep}
        onViewMode={onViewMode}
        onFit={onFit}
        onZoom={onZoom}
      />
      <PdfActionControls
        container={container}
        searchOpen={searchOpen}
        onToggleSearch={onToggleSearch}
        onRotate={onRotate}
        onDownload={onDownload}
      />
    </div>
  );
}
