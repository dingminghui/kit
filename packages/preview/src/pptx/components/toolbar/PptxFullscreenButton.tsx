import { Maximize, Minimize } from "lucide-react";
import type { RefObject } from "react";
import { useEffect, useState } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";

interface PptxFullscreenButtonProps {
  container: RefObject<HTMLDivElement | null>;
}

export function PptxFullscreenButton({ container }: PptxFullscreenButtonProps) {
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
    <ToolbarButton
      label={fullscreen ? "退出全屏" : "进入全屏"}
      className="hidden @lg:inline-flex"
      onClick={toggle}
    >
      {fullscreen ? <Minimize /> : <Maximize />}
    </ToolbarButton>
  );
}
