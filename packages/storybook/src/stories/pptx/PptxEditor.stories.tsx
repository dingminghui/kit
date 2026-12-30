import type { AssetRegistry, PptxFitMode, PptxPresentation, PptxSourceReport } from "@kit/pptx";
import { DEFAULT_PPTX_FONT_MAP, PptxEditorCanvas, usePptxDocument, usePptxEditor } from "@kit/pptx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Maximize2, PanelLeft, PanelRight, PanelsTopLeft, Type } from "lucide-react";
import { useState } from "react";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { Heading, SamplePicker } from "../../components/Workbench.js";
import { ContextMenu, type ContextMenuState } from "./components/editor/ContextMenu.js";
import { Inspector } from "./components/editor/Inspector.js";
import { Slides } from "./components/editor/Slides.js";
import { ExportButton, Toolbar } from "./components/editor/Toolbar.js";
import { DECK_FINAL_FILE, DECK_FINAL_TITLE, PPTX_DEMO_FILES, pptxSampleUrl } from "./utils/deck.js";

function EditorHost() {
  const [file, setFile] = useState(DECK_FINAL_FILE);
  return <EditorLoader key={file} file={file} onFileChange={setFile} />;
}

function EditorLoader({
  file,
  onFileChange,
}: {
  file: string;
  onFileChange: (next: string) => void;
}) {
  const doc = usePptxDocument({ source: pptxSampleUrl(file) });
  if (doc.error) {
    return (
      <main className="studio grid place-items-center text-sm text-danger">
        加载 {file} 失败：{doc.error.message}
      </main>
    );
  }
  if (!doc.presentation || !doc.assets) {
    return (
      <main className="studio grid place-items-center text-sm text-secondary">
        正在加载 {file}…
      </main>
    );
  }
  return (
    <Editor
      file={file}
      onFileChange={onFileChange}
      initialPresentation={doc.presentation}
      assets={doc.assets}
      sourceReport={doc.sourceReport}
    />
  );
}

function Editor({
  file,
  onFileChange,
  initialPresentation,
  assets,
  sourceReport,
}: {
  file: string;
  onFileChange: (next: string) => void;
  initialPresentation: PptxPresentation;
  assets: AssetRegistry;
  sourceReport?: PptxSourceReport;
}) {
  const [slideIndex, setSlideIndex] = useState(0);
  const editor = usePptxEditor({
    sourceReport,
    initialPresentation,
    assets,
    fileName: file,
    slideIndex,
    onSlideChange: setSlideIndex,
  });
  const [left, setLeft] = useState(() => typeof window === "undefined" || window.innerWidth >= 800);
  const [right, setRight] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 620,
  );
  const [fitMode, setFitMode] = useState<PptxFitMode>("fit-page");
  const [scale, setScale] = useState<number | undefined>(undefined);
  const [fontMapEnabled, setFontMapEnabled] = useState(true);
  const [missingFonts, setMissingFonts] = useState<string[]>([]);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const fontMap = fontMapEnabled ? DEFAULT_PPTX_FONT_MAP : undefined;
  const slide = editor.activeSlide;
  const title = file === DECK_FINAL_FILE ? DECK_FINAL_TITLE : file;
  return (
    <main className="studio">
      <Heading icon={PanelsTopLeft} title={title}>
        <SamplePicker files={PPTX_DEMO_FILES} file={file} change={onFileChange} />
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-secondary">
          {editor.isDirty ? "未保存" : "已保存"}
        </span>
        <ToolbarButton
          label="标记已保存"
          disabled={!editor.isDirty && !editor.editingElementId}
          onClick={() => editor.markSaved()}
        />
        {fitMode === "custom" && scale !== undefined && (
          <ToolbarButton
            label="恢复适应页面"
            icon={Maximize2}
            onClick={() => {
              setFitMode("fit-page");
              setScale(undefined);
            }}
          >
            {Math.round(scale * 100)}%
          </ToolbarButton>
        )}
        <div className="cluster ml-auto">
          <ToolbarButton
            label="字体替身映射"
            icon={Type}
            aria-pressed={fontMapEnabled}
            onClick={() => setFontMapEnabled((v) => !v)}
          />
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
        {left && <Slides editor={editor} fontMap={fontMap} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="stage m-5">
            <PptxEditorCanvas
              className="size-full"
              editor={editor}
              fitMode={fitMode}
              scale={scale}
              fontMap={fontMap}
              onMissingFonts={setMissingFonts}
              onScaleChange={(next) => {
                setFitMode("custom");
                setScale(next);
              }}
              onElementContextMenu={(element, event) => {
                if (!editor.selectedIds.includes(element.uid)) {
                  editor.selectElements([element.uid]);
                }
                setContextMenu({ x: event.clientX, y: event.clientY, element });
              }}
              onCanvasContextMenu={(event) => {
                setContextMenu({ x: event.clientX, y: event.clientY });
              }}
            />
          </div>
          <ContextMenu menu={contextMenu} editor={editor} onClose={() => setContextMenu(null)} />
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
      {missingFonts.length > 0 && (
        <footer className="strip" role="status" aria-live="polite">
          <span>
            本机缺失字体（{missingFonts.length}）：{missingFonts.join("、")}
            （预览使用默认回退，导出保留原字体名）
          </span>
        </footer>
      )}
    </main>
  );
}
export default {
  title: "Packages/PPTX",
  id: "packages-pptx-kit-pptx-editor",
} satisfies Meta;
export const ControlledEditorWorkbench: StoryObj = {
  name: "受控编辑工作台",
  render: () => <EditorHost />,
};
