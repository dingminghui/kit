import { DocxViewer } from "@kit/docx";
import { ExcelViewer } from "@kit/excel";
import { ImageViewer } from "@kit/image";
import { PdfViewer } from "@kit/pdf";
import { PptxEditorCanvas, PptxViewer } from "@kit/pptx";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AlertTriangle, RefreshCw, ShieldAlert, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { Heading } from "../../components/Workbench.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { History } from "../pptx/components/editor/Toolbar.js";
import { AiCursorOverlay } from "../pptx/components/stream/AiCursorOverlay.js";
import { Queue } from "../pptx/components/stream/Queue.js";
import { useGeneration } from "../pptx/hooks/useGeneration.js";

type FormatKind = "image" | "pdf" | "docx" | "excel" | "pptx";
type FaultKind = "missing" | "corrupted" | "empty" | "valid";

const FORMAT_LABELS: Record<FormatKind, string> = {
  image: "Image (@kit/image)",
  pdf: "PDF (@kit/pdf)",
  docx: "Docx (@kit/docx)",
  excel: "Excel (@kit/excel)",
  pptx: "PPTX (@kit/pptx)",
};

const VALID_SOURCES: Record<FormatKind, string> = {
  image: `/samples/image/${encodeURIComponent("微信图片_20251208092614_86_31.jpg")}`,
  pdf: `/samples/pdf/${encodeURIComponent("2025-12-08检查单.pdf")}`,
  docx: `/samples/docx/${encodeURIComponent("简要病史.docx")}`,
  excel: `/samples/excel/${encodeURIComponent("投放内容.xlsx")}`,
  pptx: "/samples/pptx/deck_final.pptx",
};

const MISSING_SOURCES: Record<FormatKind, string> = {
  image: "/samples/image/does-not-exist.png",
  pdf: "/samples/pdf/does-not-exist.pdf",
  docx: "/samples/docx/does-not-exist.docx",
  excel: "/samples/excel/does-not-exist.xlsx",
  pptx: "/samples/pptx/does-not-exist.pptx",
};

function makeCorruptedBlob(format: FormatKind): Blob {
  if (format === "image") return new Blob(["not-a-valid-png"], { type: "image/png" });
  if (format === "pdf") return new Blob(["%PDF-corrupted-body"], { type: "application/pdf" });
  if (format === "docx")
    return new Blob(["corrupted-docx-zip"], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
  if (format === "excel")
    return new Blob(["corrupted-xlsx-zip"], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  return new Blob(["corrupted-pptx-zip"], {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
}

function DocumentLoadErrorDemo() {
  const [format, setFormat] = useState<FormatKind>("pdf");
  const [fault, setFault] = useState<FaultKind>("missing");
  const [status, setStatus] = useState("idle");
  const [errorText, setErrorText] = useState("");
  const [attempt, setAttempt] = useState(0);

  const source = useMemo(() => {
    if (fault === "empty") return undefined;
    if (fault === "missing") return MISSING_SOURCES[format];
    if (fault === "corrupted") return makeCorruptedBlob(format);
    return VALID_SOURCES[format];
  }, [format, fault]);

  function switchScenario(nextFormat: FormatKind, nextFault: FaultKind) {
    setFormat(nextFormat);
    setFault(nextFault);
    setStatus(nextFault === "empty" ? "idle" : "loading");
    setErrorText("");
    setAttempt((n) => n + 1);
  }

  const common = {
    source,
    className: "size-full",
    onStatusChange: (next: string) => {
      setStatus(next);
      if (next !== "error") setErrorText("");
    },
    onLoadError: (error: Error) => setErrorText(error.message),
  };

  function renderViewer() {
    const key = `${format}-${fault}-${attempt}`;
    if (format === "image") return <ImageViewer key={key} {...common} />;
    if (format === "pdf") return <PdfViewer key={key} {...common} />;
    if (format === "docx") return <DocxViewer key={key} {...common} />;
    if (format === "excel") return <ExcelViewer key={key} {...common} />;
    return <PptxViewer key={key} {...common} fitMode="fit-page" />;
  }

  return (
    <main className="studio">
      <Heading title="多格式加载异常与宿主兜底" icon={ShieldAlert}>
        <select
          aria-label="选择组件格式"
          className="field"
          value={format}
          onChange={(e) => switchScenario(e.target.value as FormatKind, fault)}
        >
          {(Object.keys(FORMAT_LABELS) as FormatKind[]).map((key) => (
            <option key={key} value={key}>
              {FORMAT_LABELS[key]}
            </option>
          ))}
        </select>
        <ToolbarButton
          label="404 资源不存在"
          aria-pressed={fault === "missing"}
          onClick={() => switchScenario(format, "missing")}
        />
        <ToolbarButton
          label="损坏文件流"
          aria-pressed={fault === "corrupted"}
          onClick={() => switchScenario(format, "corrupted")}
        />
        <ToolbarButton
          label="空源 (idle)"
          aria-pressed={fault === "empty"}
          onClick={() => switchScenario(format, "empty")}
        />
        <ToolbarButton
          label="恢复为有效样例"
          className="primary ml-auto"
          icon={RefreshCw}
          onClick={() => switchScenario(format, "valid")}
        >
          恢复有效样例
        </ToolbarButton>
      </Heading>

      <div className="bar text-xs text-secondary">
        <span>
          当前状态：<strong className="text-foreground">{status}</strong>
        </span>
        {errorText && <span className="text-danger">onLoadError：{errorText}</span>}
      </div>

      <div className="stage m-5">
        {renderViewer()}
        {status === "idle" && (
          <div className="bg-card/90 text-secondary absolute inset-0 grid place-content-center gap-2 text-center">
            <p className="text-foreground font-medium">未传入文件源（status = idle）</p>
            <p className="text-xs">无样式组件内部不渲染占位，由宿主自由接管空态 UI。</p>
          </div>
        )}
        {status === "error" && (
          <div
            role="alert"
            className="bg-card/95 absolute inset-0 grid place-content-center justify-items-center gap-3 p-6 text-center"
          >
            <AlertTriangle size={28} className="text-danger" />
            <p className="text-foreground text-sm font-semibold">
              {FORMAT_LABELS[format]} 加载失败
            </p>
            <p className="text-danger max-w-md text-xs">{errorText || "未知错误"}</p>
            <div className="cluster">
              <ToolbarButton
                label="重试当前异常源"
                icon={RefreshCw}
                onClick={() => switchScenario(format, fault)}
              >
                重试当前源
              </ToolbarButton>
              <ToolbarButton
                label="切换有效样例恢复"
                className="primary"
                onClick={() => switchScenario(format, "valid")}
              >
                切换有效样例
              </ToolbarButton>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function StreamErrorDemo({ mode }: { mode: "partial" | "fatal" }) {
  const isPartial = mode === "partial";
  const generation = useGeneration({
    failedPageIndex: isPartial ? 2 : undefined,
    fatalAtPageIndex: isPartial ? undefined : 2,
    enableReveal: true,
  });
  const { editor, stream, reveal, interruptAndEdit, events, message, loadingDeck, start } =
    generation;
  const idle = stream.status === "idle";

  return (
    <main className="studio">
      <Heading
        title={isPartial ? "流式单页失败与局部重试（slide_error）" : "流式全局中断（error）"}
        icon={AlertTriangle}
      >
        <ToolbarButton
          label="开始模拟异常流"
          className="primary"
          icon={Sparkles}
          disabled={loadingDeck || stream.status === "streaming"}
          onClick={() => void start()}
        >
          {loadingDeck ? "正在解析素材…" : "开始模拟"}
        </ToolbarButton>
        <div className="ml-auto">
          <History editor={editor} />
        </div>
      </Heading>
      <div className="bar text-xs text-secondary">
        <span role="status" className={stream.status === "error" ? "text-danger font-medium" : ""}>
          {message}
        </span>
        <span className="ml-auto">
          状态：{stream.status} · {editor.numSlides} / {stream.totalSlides || 15} 页就绪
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
            <div className="text-secondary grid h-full place-content-center justify-items-center gap-2 px-6 text-center">
              <AlertTriangle size={32} className="text-danger" />
              <p className="text-foreground text-base font-semibold">
                {isPartial ? "模拟第 3 页渲染超时（其余页继续生成）" : "模拟第 3 页时服务端断流"}
              </p>
              <p className="text-xs">
                {isPartial
                  ? "验证 slide_error 不会阻塞后续页，点击左侧「重试」可无损补回且不污染撤销栈。"
                  : "验证 SSE 抛出全局 error 时已生成的第 1~2 页仍保留在画布中可编辑。"}
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="strip">
        <strong>事件记录</strong>
        <code>{events.join(" ← ") || "等待开始"}</code>
      </div>
    </main>
  );
}

export default {
  title: "Packages/Error States",
  tags: ["autodocs"],
} satisfies Meta;

export const DocumentLoadErrors: StoryObj = {
  name: "多格式加载异常与空态",
  render: () => <DocumentLoadErrorDemo />,
};

export const PptxStreamPartialError: StoryObj = {
  name: "PPTX 流式单页失败与重试",
  render: () => <StreamErrorDemo mode="partial" />,
};

export const PptxStreamFatalError: StoryObj = {
  name: "PPTX 流式全局中断",
  render: () => <StreamErrorDemo mode="fatal" />,
};
