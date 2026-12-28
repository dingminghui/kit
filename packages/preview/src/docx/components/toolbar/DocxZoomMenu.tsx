import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import type { DocxFitMode } from "../../types.js";

const MODES = {
  auto: "自动缩放",
  "actual-size": "实际大小",
  "fit-width": "适合宽度",
} as const;

type ZoomModeKey = keyof typeof MODES;
type ZoomOptionValue = ZoomModeKey | number;

const PRESET_PERCENTS = [50, 75, 100, 125, 150, 200] as const;

export interface DocxZoomMenuProps {
  container: RefObject<HTMLDivElement | null>;
  fitMode: DocxFitMode;
  scale: number;
  minScale: number;
  maxScale: number;
  scaleStep: number;
  onFit: (mode: DocxFitMode) => void;
  onZoom: (scale: number) => void;
}

function getSelectedZoomOption(
  fitMode: DocxFitMode,
  scale: number,
  preferActualSize: boolean,
): ZoomOptionValue {
  if (fitMode !== "custom") return fitMode;
  if (preferActualSize && scale === 1) return "actual-size";
  return Math.round(scale * 100);
}

/** 实际大小和 100% 共用自定义缩放，菜单仅勾选最近选择的一项。 */
export function DocxZoomMenu({
  fitMode,
  scale,
  onFit,
  onZoom,
  container,
  minScale,
  maxScale,
  scaleStep,
}: DocxZoomMenuProps) {
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [preferActualSize, setPreferActualSize] = useState(false);

  const percent = Math.round(scale * 100);
  const selected = getSelectedZoomOption(fitMode, scale, preferActualSize);
  const triggerLabel = fitMode === "custom" ? `${percent}%` : MODES[fitMode];

  function close() {
    setOpen(false);
    root.current?.querySelector("button")?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    const trigger = root.current;
    const panel = menu.current;
    const viewer = container.current;
    if (!open || !trigger || !panel || !viewer) return;

    function dismiss(event: Event) {
      if (event.target instanceof Node && !trigger?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    // 宿主卡片可能裁切溢出内容，按工具栏下方的实际可用空间限制高度
    const resize = new ResizeObserver(() => {
      const available = viewer.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
      panel.style.maxHeight = `${Math.max(0, available - 8)}px`;
    });
    resize.observe(viewer);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      resize.disconnect();
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open, container]);

  function handleSelect(value: ZoomOptionValue) {
    setPreferActualSize(value === "actual-size");
    if (typeof value === "number") {
      onZoom(value / 100);
    } else if (value === "actual-size") {
      onZoom(1);
    } else {
      onFit(value);
    }
    close();
  }

  function renderOption(value: ZoomOptionValue) {
    const isChecked = selected === value;
    const optionText = typeof value === "number" ? `${value}%` : MODES[value];
    return (
      <button
        key={value}
        type="button"
        role="menuitemradio"
        aria-checked={isChecked}
        onClick={() => handleSelect(value)}
        className="flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none aria-checked:font-medium"
      >
        <span className="size-4 shrink-0">{isChecked && <Check className="size-4" />}</span>
        <span>{optionText}</span>
      </button>
    );
  }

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
      <div ref={root} className="relative">
        <ToolbarButton
          label="缩放选项"
          expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="w-24 gap-1"
        >
          {triggerLabel} <ChevronDown className="text-muted-foreground" />
        </ToolbarButton>
        {open && (
          <div
            ref={menu}
            role="menu"
            aria-label="缩放选项"
            className="absolute top-full left-1/2 z-50 mt-2 w-40 -translate-x-1/2 overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md"
          >
            {(Object.keys(MODES) as ZoomModeKey[]).map(renderOption)}
            <div className="my-1 h-px bg-border" />
            {PRESET_PERCENTS.filter(
              (value) => value / 100 >= minScale && value / 100 <= maxScale,
            ).map(renderOption)}
          </div>
        )}
      </div>
      <ToolbarButton
        label="放大"
        disabled={scale >= maxScale}
        className="hidden @xl:inline-flex"
        onClick={() => onZoom(scale + scaleStep)}
      >
        <Plus />
      </ToolbarButton>
    </div>
  );
}
