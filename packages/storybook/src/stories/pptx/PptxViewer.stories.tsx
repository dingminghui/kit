import type { PptxPresentation, PptxViewerHandle } from "@kit/pptx";
import { DEFAULT_PPTX_FONT_MAP, PptxViewer } from "@kit/pptx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PanelLeft, Play, Presentation, Type } from "lucide-react";
import { useRef, useState } from "react";
import { Pager, useSearch } from "../../components/Controls.js";
import { DownloadButton, Heading, SamplePicker, useLoading } from "../../components/Workbench.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { SlideThumb } from "./components/SlideThumb.js";
import { PresenterOverlay } from "./components/presenter/PresenterOverlay.js";
import { PPTX_SAMPLE_FILES } from "./components/presenter/constants.js";

function PptxHost() {
  const [file, setFile] = useState(PPTX_SAMPLE_FILES[0]);
  return <Reader key={file} file={file} change={setFile} />;
}

function Reader({ file, change }: { file: string; change: (name: string) => void }) {
  const viewer = useRef<PptxViewerHandle>(null);
  const [doc, setDoc] = useState<PptxPresentation>();
  const [page, setPage] = useState(1);
  const [single, setSingle] = useState(true);
  const [sidebar, setSidebar] = useState(true);
  const [presenting, setPresenting] = useState(false);
  const [fontMapEnabled, setFontMapEnabled] = useState(true);
  const [missingFonts, setMissingFonts] = useState<string[]>([]);
  const search = useSearch(viewer);
  const loading = useLoading();
  const go = (p: number) => viewer.current?.goToSlide(p);
  const fontMap = fontMapEnabled ? DEFAULT_PPTX_FONT_MAP : undefined;

  return (
    <main className="studio">
      <Heading title="演示文稿" icon={Presentation}>
        <SamplePicker files={PPTX_SAMPLE_FILES} file={file} change={change} />
        <DownloadButton download={() => viewer.current?.download(file)} />
      </Heading>
      <div className="bar">
        <ToolbarButton
          icon={PanelLeft}
          label="缩略图"
          aria-pressed={sidebar}
          onClick={() => setSidebar(!sidebar)}
        />
        <Pager page={page} count={doc?.slides.length ?? 0} go={go} />
        <ToolbarButton label="单页" aria-pressed={single} onClick={() => setSingle(true)} />
        <ToolbarButton label="连续" aria-pressed={!single} onClick={() => setSingle(false)} />
        <ToolbarButton
          icon={Type}
          label="字体映射"
          aria-pressed={fontMapEnabled}
          onClick={() => setFontMapEnabled((v) => !v)}
        />
        <ToolbarButton
          icon={Play}
          label="放映"
          disabled={!doc}
          onClick={() => setPresenting(true)}
        />
        <div className="ml-auto">{search.bar}</div>
      </div>
      <div className="flex min-h-0 flex-1">
        {sidebar && (
          <aside className="rail">
            {doc?.slides.map((slide, i) => (
              <SlideThumb
                key={i}
                slide={slide}
                doc={doc}
                page={i + 1}
                active={page === i + 1}
                go={() => go(i + 1)}
                fontMap={fontMap}
              />
            ))}
          </aside>
        )}
        <div className="stage m-5">
          <PptxViewer
            className="size-full"
            source={`/samples/pptx/${encodeURIComponent(file)}`}
            viewerRef={viewer}
            slide={page}
            onSlideChange={setPage}
            fitMode="fit-page"
            viewMode={single ? "single" : "continuous"}
            fontMap={fontMap}
            onMissingFonts={setMissingFonts}
            onLoadSuccess={({ presentation }) => setDoc(presentation)}
            {...loading.events}
            {...search.props}
          />
          {loading.overlay}
        </div>
      </div>
      {(fontMapEnabled || missingFonts.length > 0) && (
        <footer className="strip">
          <span>字体映射：{fontMapEnabled ? "已开启" : "未开启"}</span>
          {missingFonts.length > 0 && (
            <span>
              缺失字体（{missingFonts.length}）：{missingFonts.join("、")}
            </span>
          )}
        </footer>
      )}
      {presenting && doc && (
        <PresenterOverlay
          presentation={doc}
          slide={page}
          onSlideChange={setPage}
          onExit={() => setPresenting(false)}
          fontMap={fontMap}
        />
      )}
    </main>
  );
}

export default { title: "Packages/PPTX", tags: ["autodocs"] } satisfies Meta;
export const ReadonlyWorkbench: StoryObj = { name: "只读预览", render: () => <PptxHost /> };
