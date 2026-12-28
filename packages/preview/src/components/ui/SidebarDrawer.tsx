import { X } from "lucide-react";
import { useEffect, type ReactNode, type RefObject } from "react";

/** 与 Tailwind 容器断点 `@2xl`（42rem = 672px）保持一致 */
const DRAWER_BREAKPOINT_PX = 672;

export function isDrawerContainer(container: RefObject<HTMLElement | null>) {
  const width = container.current?.clientWidth;
  return width !== undefined && width > 0 && width < DRAWER_BREAKPOINT_PX;
}

export interface SidebarDrawerProps {
  container: RefObject<HTMLElement | null>;
  label: string;
  header: ReactNode;
  children: ReactNode;
  onClose: () => void;
}

/**
 * 预览器侧边栏容器：基于宿主 `@container` 宽度自动适配。
 * 容器宽 >= 672px（`@2xl`）时为左侧并排栏，窄容器下切换为不挤压预览主体的浮层抽屉。
 */
export function SidebarDrawer({ container, label, header, children, onClose }: SidebarDrawerProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isDrawerContainer(container)) {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [container, onClose]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 z-20 bg-foreground/20 backdrop-blur-[1px] @2xl:hidden"
      />
      <aside
        aria-label={label}
        className="absolute inset-y-0 left-0 z-30 flex min-h-0 w-[min(18rem,85%)] shrink-0 flex-col border-r border-border bg-card shadow-lg @2xl:static @2xl:z-auto @2xl:w-64 @2xl:shadow-none"
      >
        <div className="flex items-center gap-1.5 p-2">
          <div className="min-w-0 flex-1">{header}</div>
          <button
            type="button"
            aria-label="关闭侧边栏"
            onClick={onClose}
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground @2xl:hidden"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </aside>
    </>
  );
}
