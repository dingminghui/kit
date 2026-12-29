import type { LucideIcon } from "lucide-react";
import { Download, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { ToolbarButton } from "./ui/ToolbarButton.js";

export function Heading({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="bar min-h-14">
      <h1 className="mr-2 flex items-center gap-2.5 text-sm font-semibold">
        <span className="grid size-8 place-items-center rounded-lg bg-primary text-card">
          <Icon size={18} />
        </span>
        {title}
      </h1>
      {children}
    </header>
  );
}

export function SamplePicker({
  files,
  file,
  change,
}: {
  files: string[];
  file: string;
  change: (file: string) => void;
}) {
  return (
    <select
      className="field max-w-full"
      aria-label="选择样例"
      value={file}
      onChange={(e) => change(e.target.value)}
    >
      {!files.includes(file) && <option value={file}>{file}</option>}
      {files.map((name) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  );
}

export function DownloadButton({ download }: { download: () => void | Promise<void> }) {
  const [error, setError] = useState(false);
  return (
    <div className="cluster ml-auto">
      {error && (
        <span role="alert" className="text-danger">
          下载失败
        </span>
      )}
      <ToolbarButton
        label="下载"
        icon={Download}
        onClick={async () => {
          setError(false);
          try {
            await download();
          } catch {
            setError(true);
          }
        }}
      >
        下载
      </ToolbarButton>
    </div>
  );
}

const labels = { idle: "等待加载", loading: "加载中", ready: "已加载", error: "加载失败" };
export function useLoading() {
  const [status, onStatusChange] = useState<keyof typeof labels>("loading");
  const [progress, onLoadProgress] = useState<number>();
  const [error, onLoadError] = useState<Error>();
  return {
    label: labels[status],
    ready: status === "ready",
    events: { onStatusChange, onLoadProgress, onLoadError },
    overlay: status !== "ready" && (
      <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-background/95">
        <div className="cluster max-w-md p-4">
          {status === "loading" && <LoaderCircle className="animate-spin text-primary" size={18} />}
          {labels[status]}{" "}
          {status === "loading" && progress !== undefined && Math.round(progress * 100) + "%"}
          {status === "error" && <span className="text-danger">{error?.message}</span>}
        </div>
      </div>
    ),
  };
}
