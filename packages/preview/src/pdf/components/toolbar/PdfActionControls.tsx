import { Download, RotateCw, Search } from "lucide-react";
import type { RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import { PdfFullscreenButton } from "./PdfFullscreenButton.js";

export interface PdfActionControlsProps {
  container: RefObject<HTMLDivElement | null>;
  searchOpen: boolean;
  onToggleSearch: () => void;
  onRotate: () => void;
  onDownload: () => void;
}

export function PdfActionControls({
  container,
  searchOpen,
  onToggleSearch,
  onRotate,
  onDownload,
}: PdfActionControlsProps) {
  return (
    <div className="flex items-center gap-0.5 px-1">
      <ToolbarButton
        label={searchOpen ? "关闭搜索" : "页内搜索 (Ctrl+F)"}
        active={searchOpen}
        onClick={onToggleSearch}
      >
        <Search />
      </ToolbarButton>
      <ToolbarButton label="顺时针旋转 90°" className="hidden @lg:inline-flex" onClick={onRotate}>
        <RotateCw />
      </ToolbarButton>
      <ToolbarButton label="下载 PDF" onClick={onDownload}>
        <Download />
      </ToolbarButton>
      <PdfFullscreenButton container={container} />
    </div>
  );
}
