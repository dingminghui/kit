import type { PptxPresentation, PptxViewerHandle } from "@kit/pptx";
import { PptxViewer } from "@kit/pptx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PanelLeft, Presentation } from "lucide-react";
import { useRef, useState } from "react";
import { Pager, useSearch } from "../../components/Controls.js";
import { DownloadButton, Heading, SamplePicker, useLoading } from "../../components/Workbench.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { SlideThumb } from "./components/SlideThumb.js";

const files = [
  "deck_final.pptx",
  "11.19邢士刚MET14跳突NSCLC病例分享-病例分享.pptx",
  "患者病例.pptx",
  "pg-3b1c70f630974227.pptx",
  "pg-62a3c68040d44f80.pptx",
  "pg-afc07cf74bab4635.pptx",
  "shapes-and-fills.pptx",
  "charts-showcase.pptx",
  "theme-accent-color.pptx",
];
function PptxHost() {
  const [file, setFile] = useState(files[0]);
  return <Reader key={file} file={file} change={setFile} />;
}
function Reader({ file, change }: { file: string; change: (name: string) => void }) {
  const viewer = useRef<PptxViewerHandle>(null);
  const [doc, setDoc] = useState<PptxPresentation>();
  const [page, setPage] = useState(1);
  const [single, setSingle] = useState(true);
  const [sidebar, setSidebar] = useState(true);
  const search = useSearch(viewer);
  const loading = useLoading();
  const go = (p: number) => viewer.current?.goToSlide(p);
  return (
    <main className="studio">
      <Heading title="演示文稿" icon={Presentation}>
        <SamplePicker files={files} file={file} change={change} />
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
            onLoadSuccess={({ presentation }) => setDoc(presentation)}
            {...loading.events}
            {...search.props}
          />
          {loading.overlay}
        </div>
      </div>
    </main>
  );
}
export default { title: "Packages/PPTX", tags: ["autodocs"] } satisfies Meta;
export const ReadonlyWorkbench: StoryObj = { name: "只读预览", render: () => <PptxHost /> };
