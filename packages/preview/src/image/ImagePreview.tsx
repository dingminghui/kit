import { Image as ImageIcon } from "lucide-react";
import type { PreviewRendererProps } from "../types.js";

export function ImagePreview({ fileName }: PreviewRendererProps) {
  return (
    <div className="m-auto flex flex-col items-center gap-2 p-6 text-center">
      <ImageIcon className="size-8 text-muted-foreground" />
      <p className="text-base font-semibold text-foreground">图片预览占位（@kit/preview/image）</p>
      <p className="text-sm text-muted-foreground">
        {fileName ? `当前文件：${fileName}` : "待接入图片手势缩放与旋转逻辑"}
      </p>
    </div>
  );
}
