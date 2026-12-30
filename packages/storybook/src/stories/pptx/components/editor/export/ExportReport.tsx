import type {
  PptxEditorController,
  PptxExportResult,
  PptxExportWarning,
  PptxExportWarningSeverity,
} from "@kit/pptx";
import { AlertTriangle, ChevronRight, Info, X, XCircle } from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";

export const ExportModeContext = createContext<
  Pick<PptxExportResult, "mode" | "preservedSlides"> | undefined
>(undefined);

export function ExportModeLabel() {
  const report = useContext(ExportModeContext);
  if (!report) return null;
  if (report.mode === "hybrid")
    return <>混合回写，已无损保留 {report.preservedSlides?.length ?? 0} 页原生内容</>;
  return <>全量重建</>;
}

interface ExportReportProps {
  editor: PptxEditorController;
  warnings: PptxExportWarning[];
  anchorEl: HTMLElement | null;
  onClose: () => void;
}

interface SlideGroup {
  slideNumber: number;
  items: PptxExportWarning[];
}

function severityLabel(severity?: PptxExportWarningSeverity) {
  if (severity === "skipped") return "已跳过";
  if (severity === "lossy") return "降级";
  return "提示";
}

function severityTone(severity?: PptxExportWarningSeverity) {
  if (severity === "skipped") return "text-danger";
  if (severity === "lossy") return "text-primary";
  return "text-secondary";
}

function SeverityIcon({ severity }: { severity?: PptxExportWarningSeverity }) {
  if (severity === "skipped") {
    return <XCircle size={14} className="shrink-0 text-danger" aria-hidden />;
  }
  if (severity === "lossy") {
    return <AlertTriangle size={14} className="shrink-0 text-primary" aria-hidden />;
  }
  return <Info size={14} className="shrink-0 text-secondary" aria-hidden />;
}

function groupBySlide(warnings: PptxExportWarning[]): SlideGroup[] {
  const map = new Map<number, PptxExportWarning[]>();
  for (const warning of warnings) {
    const list = map.get(warning.slideNumber);
    if (list) list.push(warning);
    else map.set(warning.slideNumber, [warning]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a - b)
    .map(([slideNumber, items]) => ({ slideNumber, items }));
}

function computePosition(anchorEl: HTMLElement | null) {
  if (!anchorEl) return { top: 56, right: 16 };
  const rect = anchorEl.getBoundingClientRect();
  const top = Math.min(rect.bottom + 8, window.innerHeight - 120);
  const right = Math.max(12, window.innerWidth - rect.right);
  return { top, right };
}

export function ExportReport({ editor, warnings, anchorEl, onClose }: ExportReportProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(() => computePosition(anchorEl));
  const groups = useMemo(() => groupBySlide(warnings), [warnings]);

  useEffect(() => {
    function updatePos() {
      setPos(computePosition(anchorEl));
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorEl?.contains(target)) return;
      onClose();
    }
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [anchorEl, onClose]);

  function locateWarning(warning: PptxExportWarning) {
    editor.setActiveSlide(warning.slideNumber - 1);
    if (warning.elementId) {
      editor.selectElements([warning.elementId]);
    }
    onClose();
  }

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label="导出保真度报告"
      style={{ top: pos.top, right: pos.right }}
      className="fixed z-50 flex max-h-[70vh] w-80 flex-col rounded-lg border border-border bg-card text-foreground shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <AlertTriangle size={14} className="text-primary" aria-hidden />
          <span>导出提示（{warnings.length} 项）</span>
        </div>
        <ToolbarButton
          icon={X}
          label="关闭导出报告"
          className="h-6 min-w-6 px-1"
          onClick={onClose}
        />
      </div>
      <div className="px-3 pt-2 text-xs text-secondary">
        <ExportModeLabel />
      </div>
      <div className="overflow-y-auto p-2">
        {groups.map((group) => (
          <div key={group.slideNumber} className="mb-2 last:mb-0">
            <div className="px-2 py-1 text-xs font-semibold text-secondary">
              第 {group.slideNumber} 页
            </div>
            <ul className="space-y-1">
              {group.items.map((warning, idx) => (
                <li key={`${warning.code ?? "warn"}-${warning.elementId ?? idx}`}>
                  <button
                    type="button"
                    onClick={() => locateWarning(warning)}
                    className="flex w-full cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted"
                  >
                    <SeverityIcon severity={warning.severity} />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-foreground">{warning.message}</span>
                      <span
                        className={`mt-0.5 inline-block text-[11px] ${severityTone(warning.severity)}`}
                      >
                        {severityLabel(warning.severity)}
                        {warning.elementId ? " · 点击定位元素" : " · 点击跳转到该页"}
                      </span>
                    </span>
                    <ChevronRight
                      size={14}
                      className="mt-0.5 shrink-0 text-secondary"
                      aria-hidden
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>,
    document.body,
  );
}
