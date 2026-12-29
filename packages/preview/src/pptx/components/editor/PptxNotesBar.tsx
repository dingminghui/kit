import { ChevronDown, ChevronUp, StickyNote } from "lucide-react";
import { useState } from "react";
import { extractPlainText } from "../../utils/sanitize.js";
import { usePptxWorkspace } from "./PptxEditorProvider.js";

export function PptxNotesBar() {
  const workspace = usePptxWorkspace();
  const [open, setOpen] = useState(false);
  if (!workspace) return null;
  const { active, editor } = workspace;
  const note = extractPlainText(active.note ?? "");
  return (
    <div className="shrink-0 border-t border-border bg-card text-card-foreground">
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "收起演讲者备注" : "展开演讲者备注"}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
      >
        <span className="flex items-center gap-1.5">
          <StickyNote className="size-3.5" />
          演讲者备注
          {note.trim() && !open && (
            <span className="max-w-72 truncate font-normal text-muted-foreground/80">
              — {note.trim()}
            </span>
          )}
        </span>
        {open ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
      </button>
      {open && (
        <div className="border-t border-border p-2">
          <textarea
            key={active.slideId + ":" + note}
            aria-label="演讲者备注内容"
            defaultValue={note}
            placeholder="输入当前幻灯片的演讲者备注..."
            rows={3}
            onKeyDown={(event) => event.stopPropagation()}
            onBlur={(event) => {
              const next = event.currentTarget.value;
              if (next !== note) {
                editor.commitCommand({
                  type: "UPDATE_SLIDE_NOTE",
                  slideId: active.slideId,
                  note: next,
                });
              }
            }}
            className="w-full resize-y rounded-md border border-input bg-background px-2.5 py-1.5 text-xs leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      )}
    </div>
  );
}
