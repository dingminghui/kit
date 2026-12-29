import { FilePreview, resolveAdapter } from "@kit/preview";
import { docxAdapter } from "@kit/preview/docx";
import { excelAdapter } from "@kit/preview/excel";
import { imageAdapter } from "@kit/preview/image";
import { pdfAdapter } from "@kit/preview/pdf";
import type { PptxPreviewProps } from "@kit/preview/pptx";
import { pptxAdapter } from "@kit/preview/pptx";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { PreviewSidebar } from "./components/PreviewSidebar.js";
import { PLAYGROUND_SAMPLES } from "./samples.js";

const adapters = [pdfAdapter, docxAdapter, excelAdapter, pptxAdapter, imageAdapter] as const;

/** 从远程地址中提取展示用的文件名 */
function extractDisplayName(source?: File | string): string | undefined {
  if (!source) return undefined;
  if (source instanceof File) return source.name;
  try {
    const raw = new URL(source, window.location.origin).pathname.split("/").pop();
    return raw ? decodeURIComponent(raw) : source;
  } catch {
    return source;
  }
}

export function App() {
  // 手动指定的渲染器 ID；有文件/地址时默认留空以启用自动识别
  const [manualAdapterId, setManualAdapterId] = useState<string | undefined>(pdfAdapter.id);
  const [source, setSource] = useState<File | string>();
  const [urlInput, setUrlInput] = useState("");
  const [editable, setEditable] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  const fileName = extractDisplayName(source);
  const mimeType = source instanceof File ? source.type : undefined;
  const resolvedAdapter = resolveAdapter(adapters, {
    source,
    fileName,
    mimeType,
    activeAdapterId: manualAdapterId,
  });

  const pptxActive = resolvedAdapter?.id === pptxAdapter.id;
  const pptxProps = { editable, onDirtyChange: setDirty } satisfies PptxPreviewProps;
  useEffect(() => {
    setDirty(false);
  }, [source, pptxActive, editable]);

  function handleSubmitUrl(nextUrl: string) {
    setSource(nextUrl);
    // 清空手动覆盖，交由 resolveAdapter 根据 URL 扩展名自动定位对应渲染器
    setManualAdapterId(undefined);
    setDrawerOpen(false);
  }

  function handleSelectFile(nextFile: File) {
    setSource(nextFile);
    setUrlInput("");
    setManualAdapterId(undefined);
    setDrawerOpen(false);
  }

  function handleSelectSample(sampleUrl: string) {
    setSource(sampleUrl);
    setUrlInput("");
    setManualAdapterId(undefined);
    setDrawerOpen(false);
  }

  function handleSelectAdapter(adapterId: string) {
    setManualAdapterId(adapterId);
    // 若当前加载的是其他格式的内置示例，切换渲染器时自动清空，避免错配报错
    if (
      typeof source === "string" &&
      PLAYGROUND_SAMPLES.some((item) => item.url === source && item.adapterId !== adapterId)
    ) {
      setSource(undefined);
    }
  }

  function handleClear() {
    setSource(undefined);
    setUrlInput("");
    setManualAdapterId(pdfAdapter.id);
  }

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-muted/20 lg:flex-row">
      {/* 移动端顶栏：主体仍保持完整预览，控制面板收进抽屉 */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">@kit/preview</p>
          <p className="truncate text-xs text-muted-foreground">
            {fileName ?? resolvedAdapter?.label ?? "多格式文件预览工作台"}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={drawerOpen}
          aria-label="打开文件与渲染器控制抽屉"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <SlidersHorizontal className="size-3.5" />
          文件与切换
        </button>
      </header>

      {/* 左侧（移动端全屏主体）：预览区 */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col p-2 sm:p-3 lg:p-4">
        <FilePreview
          activeAdapterId={manualAdapterId}
          rendererProps={pptxActive ? pptxProps : undefined}
          adapters={adapters}
          fileName={fileName}
          mimeType={mimeType}
          source={source}
        />
      </main>

      {/* 移动端抽屉遮罩 */}
      {drawerOpen && (
        <div
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-40 bg-foreground/25 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* 右侧：桌面端常驻侧栏，移动端为浮层抽屉 */}
      <div
        className={
          drawerOpen
            ? "fixed inset-y-0 right-0 z-50 flex w-[min(22rem,88vw)] shadow-xl lg:static lg:z-auto lg:w-auto lg:shadow-none"
            : "hidden lg:flex"
        }
      >
        <PreviewSidebar
          adapters={adapters}
          fileName={fileName}
          manualAdapterId={manualAdapterId}
          resolvedAdapter={resolvedAdapter}
          editable={editable}
          dirty={dirty}
          onEditableChange={setEditable}
          source={source}
          urlInput={urlInput}
          onClear={handleClear}
          onCloseDrawer={() => setDrawerOpen(false)}
          onSelectAdapter={handleSelectAdapter}
          onSelectFile={handleSelectFile}
          onSelectSample={handleSelectSample}
          onSubmitUrl={handleSubmitUrl}
          onUrlInputChange={setUrlInput}
        />
      </div>
    </div>
  );
}
