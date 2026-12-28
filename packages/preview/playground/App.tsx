import { FilePreview } from "@kit/preview";
import { docxAdapter } from "@kit/preview/docx";
import { excelAdapter } from "@kit/preview/excel";
import { imageAdapter } from "@kit/preview/image";
import { pdfAdapter } from "@kit/preview/pdf";
import { pptxAdapter } from "@kit/preview/pptx";
import { Upload } from "lucide-react";
import { useState } from "react";

const adapters = [pdfAdapter, docxAdapter, excelAdapter, pptxAdapter, imageAdapter] as const;

export function App() {
  const [activeAdapterId, setActiveAdapterId] = useState<string>(pdfAdapter.id);
  const [file, setFile] = useState<File | undefined>(undefined);

  return (
    <main className="mx-auto flex h-screen max-w-4xl flex-col gap-4 p-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            @kit/preview Playground
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            基于默认脚手架（Tailwind v4 + shadcn 语义变量 + lucide-react）的多格式预览骨架
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground">
          <Upload className="size-4" />
          选择本地文件
          <input
            className="hidden"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              setFile(selected);
              if (selected) {
                setActiveAdapterId("");
              }
            }}
            type="file"
          />
        </label>
      </header>

      <nav className="flex flex-wrap gap-2">
        {adapters.map((adapter) => {
          const isActive = !file && activeAdapterId === adapter.id;
          return (
            <button
              className={
                isActive
                  ? "cursor-pointer rounded-md border border-primary bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                  : "cursor-pointer rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              }
              key={adapter.id}
              onClick={() => {
                setFile(undefined);
                setActiveAdapterId(adapter.id);
              }}
              type="button"
            >
              {adapter.label}
            </button>
          );
        })}
      </nav>

      <div className="min-h-0 flex-1">
        <FilePreview
          activeAdapterId={file ? undefined : activeAdapterId}
          adapters={adapters}
          fileName={file?.name}
          mimeType={file?.type}
          source={file}
        />
      </div>
    </main>
  );
}
