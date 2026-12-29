import { useEditorState } from "@tiptap/react";
import { PanelRight, Redo2, Undo2 } from "lucide-react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import type { Workspace } from "../editor/PptxEditorProvider.js";
import { usePptxWorkspace } from "../editor/PptxEditorProvider.js";
import { PptxInsertMenu } from "../editor/PptxInsertMenu.js";

function HistoryButtons({ workspace }: { workspace: Workspace }) {
  const { editor, canvas } = workspace;
  const active = canvas.session.activeEditor;
  const state = useEditorState({
    editor: active,
    selector: () => {
      const instance = active;
      if (!instance || instance.isDestroyed) return null;
      return { canUndo: instance.can().undo(), canRedo: instance.can().redo() };
    },
  });
  return (
    <div className="flex gap-0.5" onMouseDown={(event) => event.preventDefault()}>
      <ToolbarButton
        label="撤销"
        disabled={!(state?.canUndo ?? editor.canUndo)}
        onClick={() => {
          if (active) active.chain().focus().undo().run();
          else editor.undo();
        }}
      >
        <Undo2 />
      </ToolbarButton>
      <ToolbarButton
        label="重做"
        disabled={!(state?.canRedo ?? editor.canRedo)}
        onClick={() => {
          if (active) active.chain().focus().redo().run();
          else editor.redo();
        }}
      >
        <Redo2 />
      </ToolbarButton>
    </div>
  );
}

export function PptxEditControls() {
  const workspace = usePptxWorkspace();
  if (!workspace) return null;
  const { panelOpen, setPanelOpen } = workspace;
  return (
    <div className="flex items-center gap-0.5 px-1">
      <HistoryButtons workspace={workspace} />
      <span className="mx-1 h-5 w-px bg-border" />
      <PptxInsertMenu workspace={workspace} />
      <ToolbarButton
        label="属性面板"
        active={panelOpen}
        expanded={panelOpen}
        onClick={() => setPanelOpen(!panelOpen)}
      >
        <PanelRight />
      </ToolbarButton>
    </div>
  );
}
