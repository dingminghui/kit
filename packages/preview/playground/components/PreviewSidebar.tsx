import { resolveAdapter, type PreviewAdapter } from "@kit/preview";
import {
  Check,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  Link2,
  Presentation,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { useState, type DragEvent, type FormEvent } from "react";
import { PLAYGROUND_SAMPLES } from "../samples.js";

interface PreviewSidebarProps {
  editable: boolean;
  dirty: boolean;
  onEditableChange: (value: boolean) => void;
  /** 已注册的全部预览适配器 */
  adapters: readonly PreviewAdapter[];
  /** 当前输入源（本地文件或远程地址） */
  source?: File | string;
  /** 展示用的当前文件名 */
  fileName?: string;
  /** 地址输入框草稿值 */
  urlInput: string;
  /** 当前实际生效的适配器 */
  resolvedAdapter?: PreviewAdapter;
  /** 用户手动指定的适配器 ID（空表示自动匹配） */
  manualAdapterId?: string;
  /** 地址输入框变更回调 */
  onUrlInputChange: (value: string) => void;
  /** 提交远程文件地址 */
  onSubmitUrl: (url: string) => void;
  /** 选择或拖入本地文件 */
  onSelectFile: (file: File) => void;
  /** 选择内置测试素材 */
  onSelectSample: (sampleUrl: string) => void;
  /** 手动切换适配器 */
  onSelectAdapter: (adapterId: string) => void;
  /** 清空当前文件并恢复默认状态 */
  onClear: () => void;
  /** 移动端关闭控制抽屉 */
  onCloseDrawer?: () => void;
}

/** 根据适配器 ID 返回对应图标 */
function AdapterIcon({ id }: { id: string }) {
  switch (id) {
    case "pdf":
      return <FileText className="size-4 shrink-0" />;
    case "excel":
      return <FileSpreadsheet className="size-4 shrink-0" />;
    case "pptx":
      return <Presentation className="size-4 shrink-0" />;
    case "image":
      return <FileImage className="size-4 shrink-0" />;
    default:
      return <FileCode2 className="size-4 shrink-0" />;
  }
}

/** 格式化本地文件字节数 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Playground 右侧控制面板：
 * 支持多格式远程文件地址自动识别、本地文件点击/拖拽上传、渲染器切换与当前文件信息展示。
 */
export function PreviewSidebar({
  adapters,
  source,
  fileName,
  urlInput,
  resolvedAdapter,
  editable,
  dirty,
  onEditableChange,
  manualAdapterId,
  onUrlInputChange,
  onSubmitUrl,
  onSelectFile,
  onSelectSample,
  onSelectAdapter,
  onClear,
  onCloseDrawer,
}: PreviewSidebarProps) {
  const [dragging, setDragging] = useState(false);

  // 实时预判当前输入的 URL 会命中哪个预览适配器
  const trimmedUrl = urlInput.trim();
  const previewMatchedAdapter = trimmedUrl
    ? resolveAdapter(adapters, { source: trimmedUrl })
    : undefined;

  const acceptExtensions = adapters
    .flatMap((adapter) => adapter.extensions.map((ext) => `.${ext}`))
    .join(",");

  const activeAdapterId = resolvedAdapter?.id ?? adapters[0]?.id;
  const visibleSamples = PLAYGROUND_SAMPLES.filter((item) => item.adapterId === activeAdapterId);

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmedUrl) return;
    onSubmitUrl(trimmedUrl);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) {
      onSelectFile(dropped);
    }
  }

  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-l border-border bg-card lg:w-88 xl:w-96">
      {/* 顶部标题区 */}
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-foreground">
            @kit/preview
          </h1>
          <p className="text-xs text-muted-foreground">多格式文件预览工作台</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {source && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <RotateCcw className="size-3.5" />
              重置
            </button>
          )}
          {onCloseDrawer && (
            <button
              type="button"
              aria-label="关闭控制抽屉"
              onClick={onCloseDrawer}
              className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:hidden"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* 可滚动控制区 */}
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
        {/* 区块一：远程文件地址 */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="preview-url-input"
              className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-foreground"
            >
              <Globe className="size-3.5 text-muted-foreground" />
              远程文件地址
            </label>
            <span className="text-[11px] text-muted-foreground">按后缀自动定位渲染器</span>
          </div>

          <form className="flex flex-col gap-2" onSubmit={handleFormSubmit}>
            <div className="relative">
              <Link2 className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="preview-url-input"
                aria-label="远程文件地址"
                className="w-full rounded-md border border-border bg-background py-2 pr-3 pl-8 text-sm text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
                placeholder="https://.../sample.pdf / .docx / .xlsx / .png"
                type="url"
                pattern="https?://.+"
                required
                value={urlInput}
                onChange={(event) => onUrlInputChange(event.target.value)}
              />
            </div>

            {/* 实时格式识别反馈 */}
            {trimmedUrl && (
              <div className="flex items-center justify-between rounded-md bg-muted/60 px-2.5 py-1.5 text-xs">
                <span className="text-muted-foreground">格式识别</span>
                {previewMatchedAdapter ? (
                  <span className="inline-flex items-center gap-1 font-medium text-foreground">
                    <Check className="size-3.5 text-primary" />
                    自动定位：{previewMatchedAdapter.label}
                  </span>
                ) : (
                  <span className="text-muted-foreground">未匹配后缀，加载后可手动指定</span>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 cursor-pointer rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                打开预览
              </button>
              <button
                type="button"
                disabled={!urlInput && !source}
                onClick={onClear}
                className="cursor-pointer rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                清空
              </button>
            </div>
          </form>
        </section>

        {/* 区块二：本地文件上传（点击 + 拖拽） */}
        <section className="flex flex-col gap-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-foreground">
            <Upload className="size-3.5 text-muted-foreground" />
            本地文件
          </span>

          <label
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={
              dragging
                ? "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-primary bg-primary/5 px-4 py-5 text-center transition-colors"
                : "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-5 text-center transition-colors hover:border-foreground/30 hover:bg-muted/60"
            }
          >
            <Upload className="size-5 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">点击选择或拖拽文件到此处</span>
            <span className="text-xs text-muted-foreground">
              支持 PDF、Word、Excel、PPTX 与常见图片
            </span>
            <input
              accept={acceptExtensions}
              className="hidden"
              onChange={(event) => {
                const selected = event.target.files?.[0];
                if (selected) {
                  onSelectFile(selected);
                  event.target.value = "";
                }
              }}
              type="file"
            />
          </label>
        </section>

        {/* 区块三：当前文件信息 */}
        {source && (
          <section className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">当前预览</span>
              <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-secondary-foreground">
                {typeof source === "string" ? "远程地址" : "本地文件"}
              </span>
            </div>
            <p className="break-all font-medium text-foreground" title={fileName}>
              {fileName ?? "未命名文件"}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
              <span>渲染器：{resolvedAdapter?.label ?? "未匹配"}</span>
              {source instanceof File && <span>大小：{formatFileSize(source.size)}</span>}
            </div>
          </section>
        )}

        {/* 区块四：已注册渲染器列表 */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide text-foreground">预览渲染器</span>
            <span className="text-[11px] text-muted-foreground">
              {source && !manualAdapterId ? "已自动匹配" : "点击可手动切换"}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            {adapters.map((adapter) => {
              const isActive = resolvedAdapter?.id === adapter.id;
              return (
                <button
                  key={adapter.id}
                  type="button"
                  onClick={() => onSelectAdapter(adapter.id)}
                  className={
                    isActive
                      ? "flex cursor-pointer items-center justify-between gap-2 rounded-md border border-primary bg-primary px-3 py-2 text-left text-primary-foreground transition-colors"
                      : "flex cursor-pointer items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-left text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  }
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AdapterIcon id={adapter.id} />
                    <span className="truncate text-sm font-medium">{adapter.label}</span>
                  </div>
                  <span
                    className={
                      isActive
                        ? "shrink-0 text-[11px] text-primary-foreground/80"
                        : "shrink-0 text-[11px] text-muted-foreground"
                    }
                  >
                    {adapter.extensions.map((ext) => `.${ext}`).join(" ")}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {activeAdapterId === "pptx" && (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={editable}
              onClick={() => onEditableChange(!editable)}
              className="group flex min-h-8 cursor-pointer items-center gap-2 rounded-md text-xs font-semibold text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span
                aria-hidden="true"
                className="h-5 w-9 rounded-full bg-input p-0.5 transition-colors after:block after:size-4 after:rounded-full after:bg-background after:shadow-sm after:transition-transform group-aria-checked:bg-primary group-aria-checked:after:translate-x-4"
              />
              PPTX 编辑模式
            </button>
            {editable && dirty && (
              <span
                role="status"
                className="rounded bg-secondary px-2 py-1 text-xs text-secondary-foreground"
              >
                有未保存修改
              </span>
            )}
          </div>
        )}

        {/* 区块五：内置测试素材（随当前选中渲染器联动） */}
        {visibleSamples.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-foreground">
                <FolderOpen className="size-3.5 text-muted-foreground" />
                内置测试素材
              </span>
              <span className="text-[11px] text-muted-foreground">
                {resolvedAdapter?.label ?? "示例文件"}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {visibleSamples.map((sample) => {
                const isSelected = source === sample.url;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onSelectSample(sample.url)}
                    className={
                      isSelected
                        ? "flex cursor-pointer flex-col gap-0.5 rounded-md border border-primary bg-primary/10 px-3 py-2 text-left transition-colors"
                        : "flex cursor-pointer flex-col gap-0.5 rounded-md border border-border bg-background px-3 py-2 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
                    }
                  >
                    <span className="truncate text-xs font-medium text-foreground">
                      {sample.label}
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {sample.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
