import type { DocxOutlineItem, DocxViewerHandle } from "@kit/docx";
import { DocxViewer } from "@kit/docx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BookOpen, PanelLeft } from "lucide-react";
import { useRef, useState } from "react";
import { Pager, Zoom, useSearch } from "../../components/Controls.js";
import { Outline } from "../../components/Outline.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { DownloadButton, Heading, SamplePicker, useLoading } from "../../components/Workbench.js";

const files = [
  "简要病史.docx",
  "powerbi-spec.docx",
  "header-footer-styles.docx",
  "images-and-layout.docx",
];

function DocxHost() {
  const [file, setFile] = useState(files[0]);
  return <Reader key={file} file={file} change={setFile} />;
}
function Reader({ file, change }: { file: string; change: (name: string) => void }) {
  const viewer = useRef<DocxViewerHandle>(null);
  const [outline, setOutline] = useState<DocxOutlineItem[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1);
  const [fit, setFit] = useState(true);
  const [sidebar, setSidebar] = useState(true);
  const search = useSearch(viewer);
  const loading = useLoading();
  return (
    <main className="studio">
      <Heading title="Word 文档" icon={BookOpen}>
        <SamplePicker files={files} file={file} change={change} />
        <DownloadButton download={() => viewer.current?.download(file)} />
      </Heading>
      <div className="bar">
        <ToolbarButton
          icon={PanelLeft}
          label="大纲"
          aria-pressed={sidebar}
          onClick={() => setSidebar(!sidebar)}
        />
        <Pager page={page} count={count} go={(p) => viewer.current?.goToPage(p)} />
        <Zoom
          scale={scale}
          change={(s) => {
            setFit(false);
            setScale(s);
          }}
        />
        <ToolbarButton label="自动适配" aria-pressed={fit} onClick={() => setFit(true)} />
        <div className="ml-auto">{search.bar}</div>
      </div>
      <div className="flex min-h-0 flex-1">
        {sidebar && (
          <aside className="rail sm:w-60">
            <h2 className="caption">文档大纲</h2>
            {loading.ready && (
              <Outline items={outline} go={(item) => viewer.current?.scrollToOutlineItem(item)} />
            )}
          </aside>
        )}
        <div className="stage m-3">
          <DocxViewer
            source={`/samples/docx/${encodeURIComponent(file)}`}
            viewerRef={viewer}
            page={page}
            onPageChange={setPage}
            scale={scale}
            fitMode={fit ? "auto" : "custom"}
            onScaleChange={setScale}
            onOutlineChange={setOutline}
            onLoadSuccess={({ numPages }) => setCount(numPages)}
            {...loading.events}
            {...search.props}
          />
          {loading.overlay}
        </div>
      </div>
    </main>
  );
}
export default { title: "Packages/Docx", tags: ["autodocs"] } satisfies Meta;
export const ControlledWorkbench: StoryObj = { name: "受控文档工作台", render: () => <DocxHost /> };
