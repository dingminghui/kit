import type { PptxPresentation, PptxPresenterHandle } from "@kit/pptx";
import { DEFAULT_PPTX_FONT_MAP, PptxPresenter } from "@kit/pptx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Maximize2, Minimize2, Play, StickyNote, Type } from "lucide-react";
import { useRef, useState } from "react";
import { Pager } from "../../components/Controls.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { Heading, SamplePicker, useLoading } from "../../components/Workbench.js";
import { PPTX_SAMPLE_FILES } from "./components/presenter/constants.js";
import { PresenterNotes } from "./components/presenter/PresenterNotes.js";

function PresenterHost() {
  const [file, setFile] = useState(PPTX_SAMPLE_FILES[0]);
  return <PresenterStage key={file} file={file} change={setFile} />;
}

function PresenterStage({ file, change }: { file: string; change: (name: string) => void }) {
  const presenterRef = useRef<PptxPresenterHandle>(null);
  const [doc, setDoc] = useState<PptxPresentation>();
  const [page, setPage] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [showNotes, setShowNotes] = useState(true);
  const [fontMapEnabled, setFontMapEnabled] = useState(true);
  const [missingFonts, setMissingFonts] = useState<string[]>([]);
  const [exitNotice, setExitNotice] = useState(false);
  const loading = useLoading();
  const total = doc?.slides.length ?? 0;

  return (
    <main className="studio">
      <Heading title="幻灯片放映" icon={Play}>
        <SamplePicker files={PPTX_SAMPLE_FILES} file={file} change={change} />
      </Heading>
      <div className="bar">
        <Pager page={page} count={total} go={(p) => presenterRef.current?.goToSlide(p)} />
        <ToolbarButton
          icon={StickyNote}
          label="演讲者备注"
          aria-pressed={showNotes}
          onClick={() => setShowNotes((v) => !v)}
        />
        <ToolbarButton
          icon={Type}
          label="字体映射"
          aria-pressed={fontMapEnabled}
          onClick={() => setFontMapEnabled((v) => !v)}
        />
        <ToolbarButton
          icon={fullscreen ? Minimize2 : Maximize2}
          label={fullscreen ? "退出全屏" : "全屏放映"}
          onClick={() => void presenterRef.current?.toggleFullscreen()}
        />
        <span className="text-secondary ml-auto text-xs">
          支持方向键 / 空格 / PageUp / PageDown / Home / End / Esc 与点击翻页
        </span>
      </div>
      <div className="stage">
        <PptxPresenter
          className="size-full"
          presenterRef={presenterRef}
          source={`/samples/pptx/${encodeURIComponent(file)}`}
          slide={page}
          onSlideChange={(next) => {
            setExitNotice(false);
            setPage(next);
          }}
          onFullscreenChange={setFullscreen}
          onExit={() => setExitNotice(true)}
          fontMap={fontMapEnabled ? DEFAULT_PPTX_FONT_MAP : undefined}
          onMissingFonts={setMissingFonts}
          onLoadSuccess={({ presentation }) => setDoc(presentation)}
          renderNotes={
            showNotes
              ? (slide, index) => <PresenterNotes slide={slide} index={index} total={total} />
              : undefined
          }
          {...loading.events}
        />
        {loading.overlay}
      </div>
      {(exitNotice || missingFonts.length > 0) && (
        <footer className="strip" role="status" aria-live="polite">
          {exitNotice && <span>已收到 onExit 回调（按 Esc 或退出全屏触发）</span>}
          {missingFonts.length > 0 && (
            <span>
              本机缺失字体（{missingFonts.length}）：{missingFonts.join("、")}
            </span>
          )}
        </footer>
      )}
    </main>
  );
}

export default {
  title: "Packages/PPTX",
  id: "packages-pptx-kit-pptx-presenter",
} satisfies Meta;

export const PresenterWorkbench: StoryObj = {
  name: "演示放映模式",
  render: () => <PresenterHost />,
};
