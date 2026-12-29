import type { PptxActionControlsProps } from "./PptxActionControls.js";
import { PptxActionControls } from "./PptxActionControls.js";
import type { PptxPageNavigatorProps } from "./PptxPageNavigator.js";
import { PptxPageNavigator } from "./PptxPageNavigator.js";
import type { PptxViewControlsProps } from "./PptxViewControls.js";
import { PptxViewControls } from "./PptxViewControls.js";

export type PptxToolbarProps = PptxPageNavigatorProps &
  PptxViewControlsProps &
  PptxActionControlsProps;

export function PptxToolbar({
  container,
  sidebarOpen,
  onToggleSidebar,
  searchOpen,
  onToggleSearch,
  slide,
  numSlides,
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
  onDownload,
}: PptxToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="PPTX 工具栏"
      className="relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card p-1.5 text-sm text-foreground tabular-nums"
    >
      <PptxPageNavigator
        sidebarOpen={sidebarOpen}
        onToggleSidebar={onToggleSidebar}
        slide={slide}
        numSlides={numSlides}
        onNavigate={onNavigate}
      />
      <PptxViewControls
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
      <PptxActionControls
        container={container}
        searchOpen={searchOpen}
        onToggleSearch={onToggleSearch}
        onDownload={onDownload}
      />
    </div>
  );
}
