import { cn } from "../../utils/cn.js";
import { useExcelWorkbook } from "../hooks/useExcelWorkbook.js";
import type { ExcelPreviewProps } from "../types.js";
import { ExcelEmptyState, ExcelErrorState, ExcelLoadingState } from "./ExcelStatus.js";
import { ExcelViewer } from "./ExcelViewer.js";

export function ExcelPreview(props: ExcelPreviewProps) {
  const { state, reload } = useExcelWorkbook(props);
  return (
    <div
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col bg-background text-foreground",
        props.className,
      )}
    >
      {state.status === "idle" && <ExcelEmptyState />}
      {state.status === "loading" && <ExcelLoadingState progress={state.progress} />}
      {state.status === "error" && <ExcelErrorState error={state.error} onRetry={reload} />}
      {state.status === "ready" && props.source && (
        <ExcelViewer {...props} source={props.source} book={state.book} buffer={state.buffer} />
      )}
    </div>
  );
}
