import type { PdfRotation, PdfViewerHandle } from "@kit/pdf";
import { PdfViewer } from "@kit/pdf";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FileText, PanelLeft, RotateCw } from "lucide-react";
import { useRef, useState } from "react";
import { Pager, Zoom, useSearch } from "../../components/Controls.js";
import { DownloadButton, Heading, SamplePicker, useLoading } from "../../components/Workbench.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { Basic } from "./components/Basic.js";
import type { PdfInfo } from "./components/Sidebar.js";
import { Sidebar } from "./components/Sidebar.js";

const files = [
  "2025-12-08检查单.pdf",
  "tracemonkey-paper.pdf",
  "free-culture-book.pdf",
  "images-layout.pdf",
];
function PdfHost() {
  const [file, setFile] = useState(files[0]);
  return <Reader key={file} file={file} change={setFile} />;
}
function Reader({ file, change }: { file: string; change: (name: string) => void }) {
  const viewer = useRef<PdfViewerHandle>(null);
  const [info, setInfo] = useState<PdfInfo>();
  const [page, setPage] = useState(1);
  const [rotation, setRotation] = useState<PdfRotation>(0);
  const [scale, setScale] = useState(1);
  const [fit, setFit] = useState(true);
  const [sidebar, setSidebar] = useState(true);
  const search = useSearch(viewer);
  const loading = useLoading();
  const go = (p: number) => viewer.current?.goToPage(p);
  return (
    <main className="studio">
      <Heading title="PDF 阅读器" icon={FileText}>
        <SamplePicker files={files} file={file} change={change} />
        <DownloadButton download={() => viewer.current?.download(file)} />
      </Heading>
      <div className="bar">
        <ToolbarButton
          icon={PanelLeft}
          label="侧栏"
          aria-pressed={sidebar}
          onClick={() => setSidebar(!sidebar)}
        />
        <Pager page={page} count={info?.numPages ?? 0} go={go} />
        <Zoom
          scale={scale}
          change={(s) => {
            setFit(false);
            setScale(s);
          }}
        />
        <ToolbarButton label="适应页面" aria-pressed={fit} onClick={() => setFit(true)} />
        <ToolbarButton
          icon={RotateCw}
          label="旋转"
          onClick={() => setRotation(((rotation + 90) % 360) as PdfRotation)}
        />
        <div className="ml-auto">{search.bar}</div>
      </div>
      <div className="flex min-h-0 flex-1">
        {sidebar && info && loading.ready && (
          <Sidebar info={info} page={page} rotation={rotation} go={go} />
        )}
        <div className="stage m-3">
          <PdfViewer
            source={`/samples/pdf/${encodeURIComponent(file)}`}
            viewerRef={viewer}
            page={page}
            onPageChange={setPage}
            scale={scale}
            fitMode={fit ? "fit-page" : "custom"}
            rotation={rotation}
            onScaleChange={setScale}
            onLoadSuccess={setInfo}
            {...loading.events}
            {...search.props}
          />
          {loading.overlay}
        </div>
      </div>
    </main>
  );
}
export default { title: "Packages/PDF", tags: ["autodocs"] } satisfies Meta;
export const HeadlessBasic: StoryObj = { name: "极简受控与事件日志", render: () => <Basic /> };
export const FullWorkbench: StoryObj = { name: "完整阅读工作台", render: () => <PdfHost /> };
