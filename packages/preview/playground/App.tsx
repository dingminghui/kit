import { FilePreview, resolveAdapter } from "@kit/preview";
import { docxAdapter } from "@kit/preview/docx";
import { excelAdapter } from "@kit/preview/excel";
import { imageAdapter } from "@kit/preview/image";
import { pdfAdapter } from "@kit/preview/pdf";
import { pptxAdapter } from "@kit/preview/pptx";
import { useState } from "react";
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

  const fileName = extractDisplayName(source);
  const mimeType = source instanceof File ? source.type : undefined;
  const resolvedAdapter = resolveAdapter(adapters, {
    source,
    fileName,
    mimeType,
    activeAdapterId: manualAdapterId,
  });

  function handleSubmitUrl(nextUrl: string) {
    setSource(nextUrl);
    // 清空手动覆盖，交由 resolveAdapter 根据 URL 扩展名自动定位对应渲染器
    setManualAdapterId(undefined);
  }

  function handleSelectFile(nextFile: File) {
    setSource(nextFile);
    setUrlInput("");
    setManualAdapterId(undefined);
  }

  function handleSelectSample(sampleUrl: string) {
    setSource(sampleUrl);
    setUrlInput("");
    setManualAdapterId(undefined);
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
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-muted/20 lg:flex-row">
      {/* 左侧：主体预览区 */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col p-3 sm:p-4">
        <FilePreview
          activeAdapterId={manualAdapterId}
          adapters={adapters}
          fileName={fileName}
          mimeType={mimeType}
          source={source}
        />
      </main>

      {/* 右侧：文件地址、上传与渲染器控制栏 */}
      <PreviewSidebar
        adapters={adapters}
        fileName={fileName}
        manualAdapterId={manualAdapterId}
        resolvedAdapter={resolvedAdapter}
        source={source}
        urlInput={urlInput}
        onClear={handleClear}
        onSelectAdapter={handleSelectAdapter}
        onSelectFile={handleSelectFile}
        onSelectSample={handleSelectSample}
        onSubmitUrl={handleSubmitUrl}
        onUrlInputChange={setUrlInput}
      />
    </div>
  );
}
