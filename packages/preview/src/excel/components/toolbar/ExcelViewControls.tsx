import { Grid2X2, WrapText } from "lucide-react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";

export interface ExcelViewControlsProps {
  gridLines: boolean;
  wrap: boolean;
  onGridLines: () => void;
  onWrap: () => void;
}

export function ExcelViewControls({
  gridLines,
  wrap,
  onGridLines,
  onWrap,
}: ExcelViewControlsProps) {
  return (
    <div className="flex items-center gap-0.5">
      <ToolbarButton label="网格线" active={gridLines} onClick={onGridLines}>
        <Grid2X2 />
      </ToolbarButton>
      <ToolbarButton label="自动换行" active={wrap} onClick={onWrap}>
        <WrapText />
      </ToolbarButton>
    </div>
  );
}
