import { Download, Maximize, Minimize, Printer, Search } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";

export interface DocxActionControlsProps {
  container: RefObject<HTMLDivElement | null>;
  searchOpen: boolean;
  onToggleSearch: () => void;
  onPrint: () => void;
  onDownload: () => void;
}

export function DocxActionControls({
  container,
  searchOpen,
  onToggleSearch,
  onPrint,
  onDownload,
}: DocxActionControlsProps) {
  return (
    <div className="flex items-center gap-0.5 px-1">
      <ToolbarButton
        label={searchOpen ? "关闭搜索" : "页内搜索 (Ctrl+F)"}
        active={searchOpen}
        onClick={onToggleSearch}
      >
        <Search />
      </ToolbarButton>
      <ToolbarButton label="打印" onClick={onPrint}>
        <Printer />
      </ToolbarButton>
      <ToolbarButton label="下载原文件" onClick={onDownload}>
        <Download />
      </ToolbarButton>
      <DocxFullscreenButton container={container} />
    </div>
  );
}

interface DocxFullscreenButtonProps {
  container: RefObject<HTMLDivElement | null>;
}

function DocxFullscreenButton({ container }: DocxFullscreenButtonProps) {
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === container.current);
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, [container]);

  async function toggle() {
    try {
      if (fullscreen) {
        await document.exitFullscreen();
      } else {
        await container.current?.requestFullscreen();
      }
    } catch {
      // 宿主页面或 iframe 策略可能禁止全屏，静默忽略
    }
  }

  if (typeof document === "undefined" || !document.fullscreenEnabled) return null;

  return (
    <ToolbarButton label={fullscreen ? "退出全屏" : "进入全屏"} onClick={toggle}>
      {fullscreen ? <Minimize /> : <Maximize />}
    </ToolbarButton>
  );
}
