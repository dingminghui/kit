import { File, Files, Minus, Plus } from "lucide-react";
import type { RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import type { PptxFitMode, PptxViewMode } from "../../types.js";
import { PptxZoomMenu } from "./PptxZoomMenu.js";

export interface PptxViewControlsProps {
  container: RefObject<HTMLDivElement | null>;
  viewMode: PptxViewMode;
  fitMode: PptxFitMode;
  scale: number;
  minScale: number;
  maxScale: number;
  scaleStep: number;
  onViewMode: (mode: PptxViewMode) => void;
  onFit: (mode: PptxFitMode) => void;
  onZoom: (scale: number) => void;
}

export function PptxViewControls({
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
}: PptxViewControlsProps) {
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
      <PptxZoomMenu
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
