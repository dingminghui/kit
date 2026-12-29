import { PptxEditorCanvas } from "@kit/pptx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FastForward, Play, Presentation, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import { Heading, SamplePicker } from "../../components/Workbench.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { History } from "./components/editor/Toolbar.js";
import { AiCursorOverlay } from "./components/stream/AiCursorOverlay.js";
import { Queue } from "./components/stream/Queue.js";
import { Snapshot } from "./components/stream/Snapshot.js";
import { useGeneration } from "./hooks/useGeneration.js";
import { DECK_FINAL_FILE, DECK_FINAL_TITLE, PPTX_DEMO_FILES } from "./utils/deck.js";

function StreamHost() {
  const [file, setFile] = useState(DECK_FINAL_FILE);
  return <StreamDemo key={file} file={file} onFileChange={setFile} />;
}

function StreamDemo({
  file,
  onFileChange,
}: {
  file: string;
  onFileChange: (next: string) => void;
}) {
  const generation = useGeneration({ file, enableReveal: true, defaultAutoAdvance: true });
  const {
    editor,
    stream,
    reveal,
    autoAdvance,
    toggleAutoAdvance,
    interruptAndEdit,
    events,
    message,
    loadingDeck,
    start,
  } = generation;
  const idle = stream.status === "idle";
  const displayTitle = file === DECK_FINAL_FILE ? DECK_FINAL_TITLE : file;
  const hint = idle
    ? `点击「模拟流式生成」，将 ${file} 按流式协议逐页推送，每页元素逐块显现并伴随 AI 鼠标跟随与自动翻页；点击画布或切换页面会立即打断并关闭自动翻页`
    : "正在绘制第一页…";
  return (
    <main className="studio">
      <Heading title="AI 流式生成" icon={Sparkles}>
        <SamplePicker files={PPTX_DEMO_FILES} file={file} change={onFileChange} />
        <ToolbarButton
          label="模拟流式生成"
          className="primary"
          disabled={loadingDeck || stream.status === "streaming"}
          onClick={() => void start()}
        >
          {loadingDeck ? "正在解析素材…" : "模拟流式生成"}
        </ToolbarButton>
        <ToolbarButton
          label="自动翻页"
          icon={Play}
          aria-pressed={autoAdvance}
          onClick={toggleAutoAdvance}
        >
          {autoAdvance ? "自动翻页：开" : "自动翻页：关"}
        </ToolbarButton>
        {reveal.isPlaying && (
          <ToolbarButton label="跳过当前页动画" icon={FastForward} onClick={reveal.skip}>
            跳过入场
          </ToolbarButton>
        )}
        {!reveal.isPlaying && editor.activeSlide && (
          <ToolbarButton label="重播当前页逐块入场" icon={RotateCcw} onClick={reveal.replay}>
            重播入场
          </ToolbarButton>
        )}
        <div className="ml-auto">
          <History editor={editor} />
        </div>
      </Heading>
      <div className="bar text-xs text-secondary">
        <span role="status">{message}</span>
        <span className="ml-auto">
          {reveal.isPlaying
            ? `正在逐块绘制 ${reveal.step}/${reveal.totalSteps}（点击画布立即打断） · `
            : ""}
          {editor.canUndo ? "可撤销" : "暂无撤销记录"} · {editor.numSlides}
          {stream.totalSlides ? ` / ${stream.totalSlides}` : ""} 页就绪
        </span>
      </div>
      <div className="flex min-h-0 flex-1">
        {!idle && <Queue generation={generation} />}
        <div className="stage m-5">
          {editor.activeSlide ? (
            <PptxEditorCanvas
              className="size-full"
              editor={editor}
              fitMode="fit-page"
              visibleElementIds={reveal.visibleElementIds}
              enteringElementIds={reveal.enteringElementIds}
              onCanvasPointerDown={interruptAndEdit}
              renderOverlay={({ scale }) => (
                <AiCursorOverlay cursor={reveal.cursor} scale={scale} />
              )}
            />
          ) : (
            <div className="grid h-full place-content-center justify-items-center gap-3 px-6 text-center text-secondary">
              <Presentation size={38} strokeWidth={1.4} />
              <h2 className="text-xl font-semibold text-foreground">{displayTitle}</h2>
              <p>{hint}</p>
            </div>
          )}
        </div>
      </div>
      <div className="strip">
        <strong>事件记录</strong>
        <code>{events.join(" ← ") || "等待开始"}</code>
      </div>
      <Snapshot key={stream.taskId} editor={editor} />
    </main>
  );
}
export default {
  title: "Packages/PPTX",
  id: "packages-pptx-kit-pptx-stream",
} satisfies Meta;
export const StreamingGenerationAndRegenerate: StoryObj = {
  name: "流式生成与单页重生成",
  render: () => <StreamHost />,
};
