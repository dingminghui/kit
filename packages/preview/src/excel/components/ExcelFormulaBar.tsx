import { Copy, FunctionSquare } from "lucide-react";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";

interface FormulaProps {
  address: string;
  value: string;
  message: string;
  onCopy: (text: string) => void;
}
export function ExcelFormulaBar({ address, value, message, onCopy }: FormulaProps) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-border bg-background px-2 py-1 text-sm">
      <span className="w-20 shrink-0 border-r border-border text-center font-medium tabular-nums">
        {address}
      </span>
      <FunctionSquare aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <input
        aria-label="单元格内容"
        readOnly
        value={value}
        title={value}
        className="min-w-0 flex-1 bg-transparent outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
      <span role="status" className="text-xs text-muted-foreground">
        {message}
      </span>
      <ToolbarButton label="复制单元格内容" disabled={!value} onClick={() => onCopy(value)}>
        <Copy />
      </ToolbarButton>
    </div>
  );
}
