import type { AssetRegistry, PptxPresentation } from "@kit/pptx";
import { PptxEditorCanvas, usePptxDocument, usePptxEditor } from "@kit/pptx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PanelLeft, PanelRight, PanelsTopLeft } from "lucide-react";
import { useState } from "react";
import { Heading } from "../../components/Workbench.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { Inspector } from "./components/editor/Inspector.js";
import { Slides } from "./components/editor/Slides.js";
import { ExportButton, Toolbar } from "./components/editor/Toolbar.js";
import { DECK_FINAL_TITLE, DECK_FINAL_URL } from "./utils/deck.js";

function EditorLoader() {
  const doc = usePptxDocument({ source: DECK_FINAL_URL });
  if (doc.error) {
    return (
      <main className="studio grid place-items-center text-sm text-danger">
        加载 deck_final.pptx 失败：{doc.error.message}
      </main>
    );
  }
  if (!doc.presentation || !doc.assets) {
    return (
      <main className="studio grid place-items-center text-sm text-secondary">
        正在加载 deck_final.pptx…
      </main>
    );
  }
  return <Editor initialPresentation={doc.presentation} assets={doc.assets} />;
}

function Editor({
  initialPresentation,
  assets,
}: {
  initialPresentation: PptxPresentation;
  assets: AssetRegistry;
}) {
  const [slideIndex, setSlideIndex] = useState(0);
  const editor = usePptxEditor({
    initialPresentation,
    assets,
    fileName: "deck_final.pptx",
    slideIndex,
    onSlideChange: setSlideIndex,
  });
  const [left, setLeft] = useState(() => typeof window === "undefined" || window.innerWidth >= 800);
  const [right, setRight] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 620,
  );
  const slide = editor.activeSlide;
  return (
    <main className="studio">
      <Heading icon={PanelsTopLeft} title={DECK_FINAL_TITLE}>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-secondary">
          {editor.isDirty ? "未保存" : "已保存"}
        </span>
        <ToolbarButton
          label="标记已保存"
          disabled={!editor.isDirty && !editor.editingElementId}
          onClick={() => editor.markSaved()}
        />
        <div className="cluster ml-auto">
          <ToolbarButton
            label="幻灯片列表"
            icon={PanelLeft}
            aria-pressed={left}
            onClick={() => setLeft(!left)}
          />
          <ToolbarButton
            label="属性与图层"
            icon={PanelRight}
            aria-pressed={right}
            onClick={() => setRight(!right)}
          />
          <ExportButton editor={editor} />
        </div>
      </Heading>
      <Toolbar editor={editor} />
      <div className="flex min-h-0 flex-1">
        {left && <Slides editor={editor} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="stage m-5">
            <PptxEditorCanvas className="size-full" editor={editor} fitMode="fit-page" />
          </div>
          {slide && (
            <label className="flex shrink-0 flex-col gap-1 border-t border-border bg-card p-3 text-xs text-secondary">
              演讲者备注
              <textarea
                className="h-12 resize-none text-sm text-foreground"
                placeholder="输入演讲者备注"
                value={slide.note ?? ""}
                onChange={(e) => editor.updateSlideNote(slide.slideId, e.target.value)}
              />
            </label>
          )}
        </div>
        {right && <Inspector editor={editor} />}
      </div>
    </main>
  );
}
export default {
  title: "Packages/PPTX",
  id: "packages-pptx-kit-pptx-editor",
} satisfies Meta;
export const ControlledEditorWorkbench: StoryObj = {
  name: "受控编辑工作台",
  render: () => <EditorLoader />,
};
