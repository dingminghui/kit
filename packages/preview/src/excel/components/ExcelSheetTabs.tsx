import { cn } from "../../utils/cn.js";
import type { Sheet } from "../types.js";

interface TabsProps {
  sheets: Sheet[];
  index: number;
  onChange: (index: number) => void;
}
export function ExcelSheetTabs({ sheets, index, onChange }: TabsProps) {
  const sheet = sheets[index];
  return (
    <div className="flex shrink-0 items-center gap-2 border-t border-border bg-card px-2">
      <div role="group" aria-label="工作表" className="flex min-w-0 flex-1 overflow-x-auto">
        {sheets.map(({ name }, i) => (
          <button
            type="button"
            key={name}
            className={cn(
              "shrink-0 cursor-pointer border-b-2 border-transparent px-4 py-2 text-sm text-muted-foreground hover:bg-accent",
              i === index && "border-primary bg-accent font-medium text-foreground",
            )}
            aria-pressed={i === index}
            onClick={() => onChange(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <span className="shrink-0 px-1 text-xs text-muted-foreground tabular-nums">
        {sheet.rows.length} 行 × {sheet.columns.length} 列
      </span>
    </div>
  );
}
