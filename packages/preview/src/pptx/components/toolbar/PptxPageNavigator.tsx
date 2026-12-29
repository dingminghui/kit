import { ChevronLeft, ChevronRight, PanelLeft } from "lucide-react";
import { useState } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";

export interface PptxPageNavigatorProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  slide: number;
  numSlides: number;
  onNavigate: (slide: number) => void;
}

export function PptxPageNavigator({
  sidebarOpen,
  onToggleSidebar,
  slide,
  numSlides,
  onNavigate,
}: PptxPageNavigatorProps) {
  const [draft, setDraft] = useState<string>();

  return (
    <div className="flex items-center gap-0.5 px-1">
      <ToolbarButton
        label={sidebarOpen ? "收起侧边栏" : "展开侧边栏"}
        active={sidebarOpen}
        onClick={onToggleSidebar}
      >
        <PanelLeft />
      </ToolbarButton>
      <ToolbarButton
        label="上一页"
        disabled={slide <= 1}
        className="hidden @lg:inline-flex"
        onClick={() => onNavigate(slide - 1)}
      >
        <ChevronLeft />
      </ToolbarButton>
      <input
        aria-label="当前页码"
        className="h-7 w-12 rounded-md border border-border bg-background px-1 text-center outline-none focus:ring-2 focus:ring-ring"
        inputMode="numeric"
        value={draft ?? slide}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (!event.nativeEvent.isComposing && event.key === "Enter") event.currentTarget.blur();
        }}
        onBlur={() => {
          if (draft && /^-?\d+$/.test(draft.trim())) onNavigate(Number(draft));
          setDraft(undefined);
        }}
      />
      <span className="px-1 text-muted-foreground">/ {numSlides}</span>
      <ToolbarButton
        label="下一页"
        disabled={slide >= numSlides}
        className="hidden @lg:inline-flex"
        onClick={() => onNavigate(slide + 1)}
      >
        <ChevronRight />
      </ToolbarButton>
    </div>
  );
}
