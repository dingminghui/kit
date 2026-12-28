import { File, Files, Minus, Plus } from "lucide-react";
import type { RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import type { PdfFitMode, PdfViewMode } from "../../types.js";
import { PdfZoomMenu } from "./PdfZoomMenu.js";

export interface PdfViewControlsProps {
  container: RefObject<HTMLDivElement | null>;
  viewMode: PdfViewMode;
  fitMode: PdfFitMode;
  scale: number;
  minScale: number;
  maxScale: number;
  scaleStep: number;
  onViewMode: (mode: PdfViewMode) => void;
  onFit: (mode: PdfFitMode) => void;
  onZoom: (scale: number) => void;
}

export function PdfViewControls({
  container,
  viewMode,
  fitMode,
  scale,
  minScale,
  maxScale,
  scaleStep,
  onViewMode,
  onFit,
  onZoom,
}: PdfViewControlsProps) {
  return (
    <div className="flex items-center gap-0.5 px-1">
      <ToolbarButton
        label="缩小"
        disabled={scale <= minScale}
        className="hidden @xl:inline-flex"
        onClick={() => onZoom(scale - scaleStep)}
      >
        <Minus />
      </ToolbarButton>
      <PdfZoomMenu
        container={container}
        fitMode={fitMode}
        scale={scale}
        onFit={onFit}
        onZoom={onZoom}
      />
      <ToolbarButton
        label="放大"
        disabled={scale >= maxScale}
        className="hidden @xl:inline-flex"
        onClick={() => onZoom(scale + scaleStep)}
      >
        <Plus />
      </ToolbarButton>
      <span className="mx-1 hidden h-5 w-px bg-border @xl:block" />
      <ToolbarButton
        label="连续滚动模式"
        active={viewMode === "continuous"}
        className="hidden @xl:inline-flex"
        onClick={() => onViewMode("continuous")}
      >
        <Files />
      </ToolbarButton>
      <ToolbarButton
        label="单页浏览模式"
        active={viewMode === "single"}
        className="hidden @xl:inline-flex"
        onClick={() => onViewMode("single")}
      >
        <File />
      </ToolbarButton>
    </div>
  );
}
