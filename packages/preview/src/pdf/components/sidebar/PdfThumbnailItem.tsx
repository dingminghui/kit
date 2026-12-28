import { memo, useState } from "react";
import { Page } from "react-pdf";
import { cn } from "../../../utils/cn.js";
import type { PdfPageSize, PdfRotation } from "../../types.js";

export interface PdfThumbnailItemProps {
  number: number;
  active: boolean;
  visible: boolean;
  rotation: PdfRotation;
  estimate: PdfPageSize;
  onNavigate: (page: number) => void;
}

/** 缩略图独立测量，不注册为正文链接的跳转目标。 */
export const PdfThumbnailItem = memo(function PdfThumbnailItem({
  number,
  active,
  visible,
  rotation,
  estimate,
  onNavigate,
}: PdfThumbnailItemProps) {
  const [size, setSize] = useState<PdfPageSize>();
  const { width, height } = size ?? estimate;
  const aspectRatio = rotation % 180 ? height / width : width / height;

  return (
    <button
      type="button"
      data-thumbnail={number}
      aria-label={`第 ${number} 页`}
      aria-current={active ? "page" : undefined}
      onClick={() => onNavigate(number)}
      className={cn(
        "flex w-full cursor-pointer flex-col items-center gap-2 rounded-md py-3 text-xs text-muted-foreground hover:bg-muted",
        active && "bg-accent font-medium text-accent-foreground",
      )}
    >
      <div
        className={cn(
          "w-[136px] bg-white shadow-sm ring-1 ring-border",
          active && "ring-2 ring-primary",
        )}
        style={{ aspectRatio }}
      >
        {visible && (
          <Page
            pageNumber={number}
            width={136}
            rotate={size && (size.rotation + rotation) % 360}
            _enableRegisterUnregisterPage={false}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            renderMode={size ? "canvas" : "none"}
            loading={null}
            error={null}
            onLoadSuccess={(page) => {
              if (size) return;
              const viewport = page.getViewport({ scale: 1 });
              setSize({ width: viewport.width, height: viewport.height, rotation: page.rotate });
            }}
          />
        )}
      </div>
      {number}
    </button>
  );
});
