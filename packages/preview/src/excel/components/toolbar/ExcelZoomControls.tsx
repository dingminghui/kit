import { Minus, Plus } from "lucide-react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";

export interface ExcelZoomControlsProps {
  zoom: number;
  onZoom: (value: number) => void;
}

export function ExcelZoomControls({ zoom, onZoom }: ExcelZoomControlsProps) {
  return (
    <div className="flex items-center gap-0.5">
      <ToolbarButton
        label="缩小"
        disabled={zoom <= 50}
        onClick={() => onZoom(Math.max(50, zoom - 10))}
      >
        <Minus />
      </ToolbarButton>
      <ToolbarButton label="还原为 100%" className="w-16" onClick={() => onZoom(100)}>
        {zoom}%
      </ToolbarButton>
      <ToolbarButton
        label="放大"
        disabled={zoom >= 200}
        onClick={() => onZoom(Math.min(200, zoom + 10))}
      >
        <Plus />
      </ToolbarButton>
    </div>
  );
}
