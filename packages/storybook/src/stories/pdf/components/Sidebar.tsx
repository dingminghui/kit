import type { PdfRotation, PdfViewerProps } from "@kit/pdf";
import { PdfThumbnail } from "@kit/pdf";
import { useEffect, useRef, useState } from "react";
import { Outline } from "../../../components/Outline.js";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";

export type PdfInfo = Parameters<NonNullable<PdfViewerProps["onLoadSuccess"]>>[0];
type Props = { info: PdfInfo; page: number; rotation: PdfRotation; go: (page: number) => void };

function Thumbnail({ info, page, rotation, go, active }: Props & { active: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      root: ref.current?.parentElement,
      rootMargin: "240px",
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <button
      ref={ref}
      className="thumb"
      aria-current={active ? "page" : undefined}
      onClick={() => go(page)}
    >
      <div className="grid h-44 place-items-center">
        {visible && (
          <PdfThumbnail
            pdf={info.pdf}
            pageNumber={page}
            rotation={rotation}
            width={120}
            className="max-h-44 overflow-clip"
          />
        )}
      </div>
      {page}
    </button>
  );
}
export function Sidebar(props: Props) {
  const [outline, setOutline] = useState(false);
  return (
    <aside className="rail flex flex-col gap-3">
      <div className="cluster">
        <ToolbarButton label="缩略图" aria-pressed={!outline} onClick={() => setOutline(false)} />
        <ToolbarButton label="目录大纲" aria-pressed={outline} onClick={() => setOutline(true)} />
      </div>
      <div className="overflow-auto">
        {outline ? (
          <Outline items={props.info.outline} go={(item) => props.go(item.pageNumber ?? 1)} />
        ) : (
          Array.from({ length: props.info.numPages }, (_, i) => (
            <Thumbnail key={i} {...props} page={i + 1} active={props.page === i + 1} />
          ))
        )}
      </div>
    </aside>
  );
}
