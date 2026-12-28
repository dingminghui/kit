import { DocxActionControls, type DocxActionControlsProps } from "./DocxActionControls.js";
import { DocxPageNavigator, type DocxPageNavigatorProps } from "./DocxPageNavigator.js";
import { DocxZoomMenu, type DocxZoomMenuProps } from "./DocxZoomMenu.js";

export type DocxToolbarProps = DocxPageNavigatorProps & DocxZoomMenuProps & DocxActionControlsProps;

export function DocxToolbar({
  container,
  sidebarOpen,
  onToggleSidebar,
  searchOpen,
  onToggleSearch,
  page,
  numPages,
  fitMode,
  scale,
  minScale,
  maxScale,
  scaleStep,
  onNavigate,
  onFit,
  onZoom,
  onPrint,
  onDownload,
}: DocxToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Word 工具栏"
      className="relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card p-1.5 text-sm text-foreground tabular-nums"
    >
      <DocxPageNavigator
        sidebarOpen={sidebarOpen}
        onToggleSidebar={onToggleSidebar}
        page={page}
        numPages={numPages}
        onNavigate={onNavigate}
      />
      <DocxZoomMenu
        container={container}
        fitMode={fitMode}
        scale={scale}
        minScale={minScale}
        maxScale={maxScale}
        scaleStep={scaleStep}
        onFit={onFit}
        onZoom={onZoom}
      />
      <DocxActionControls
        container={container}
        searchOpen={searchOpen}
        onToggleSearch={onToggleSearch}
        onPrint={onPrint}
        onDownload={onDownload}
      />
    </div>
  );
}
