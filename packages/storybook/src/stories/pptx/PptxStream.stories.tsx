import { PptxEditorCanvas } from "@kit/pptx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Presentation, Sparkles } from "lucide-react";
import { Heading } from "../../components/Workbench.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { History } from "./components/editor/Toolbar.js";
import { Queue } from "./components/stream/Queue.js";
import { Snapshot } from "./components/stream/Snapshot.js";
import { useGeneration } from "./hooks/useGeneration.js";

function StreamDemo() {
  const generation = useGeneration();
  const { editor, stream, events, message, loadingDeck, start } = generation;
  const idle = stream.status === "idle";
  const hint = idle
    ? "点击「模拟流式生成」，将真实 deck_final.pptx（15 页）按流式协议逐页推送，第 1 页就绪后即可编辑"
    : "正在绘制第一页…";
  return (
    <main className="studio">
      <Heading title="AI 流式生成（deck_final.pptx）" icon={Sparkles}>
        <ToolbarButton
          label="模拟流式生成"
          className="primary"
          disabled={loadingDeck || stream.status === "streaming"}
          onClick={() => void start()}
        >
          {loadingDeck ? "正在解析素材…" : "模拟流式生成"}
        </ToolbarButton>
        <div className="ml-auto">
          <History editor={editor} />
        </div>
      </Heading>
      <div className="bar text-xs text-secondary">
        <span role="status">{message}</span>
        <span className="ml-auto">
          {editor.canUndo ? "可撤销" : "暂无撤销记录"} · {editor.numSlides} /{" "}
          {stream.totalSlides || 15} 页就绪
        </span>
      </div>
      <div className="flex min-h-0 flex-1">
        {!idle && <Queue generation={generation} />}
        <div className="stage m-5">
          {editor.activeSlide ? (
            <PptxEditorCanvas className="size-full" editor={editor} fitMode="fit-page" />
          ) : (
            <div className="grid h-full place-content-center justify-items-center gap-3 px-6 text-center text-secondary">
              <Presentation size={38} strokeWidth={1.4} />
              <h2 className="text-xl font-semibold text-foreground">
                左乙拉西坦：癫痫规范化治疗的循证证据链
              </h2>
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
  render: () => <StreamDemo />,
};
