import { useState } from "react";
import { Page } from "react-pdf";
import type { PdfThumbnailProps } from "../types.js";

export function PdfThumbnail({
  pdf,
  pageNumber,
  width,
  height,
  scale,
  rotation = 0,
  className,
  style,
  onLoadError,
}: PdfThumbnailProps) {
  const [natural, setNatural] = useState<number>();
  return (
    <div data-thumbnail={pageNumber} className={className} style={style}>
      <Page
        key={pdf.loadingTask.docId + "-" + pageNumber}
        pdf={pdf}
        pageNumber={pageNumber}
        width={width}
        height={height}
        scale={scale}
        rotate={((natural ?? 0) + rotation) % 360}
        _enableRegisterUnregisterPage={false}
        renderMode={natural === undefined ? "none" : "canvas"}
        renderAnnotationLayer={false}
        renderTextLayer={false}
        suspense={false}
        noData={null}
        error={null}
        loading={null}
        onLoadSuccess={(page) => setNatural(page.rotate)}
        onLoadError={onLoadError}
        onRenderError={onLoadError}
      />
    </div>
  );
}
