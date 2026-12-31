import { useImperativeHandle } from "react";
import { useDocxDocument } from "../hooks/useDocxDocument.js";
import { useDocxSearch } from "../hooks/useDocxSearch.js";
import { useDocxViewport } from "../hooks/useDocxViewport.js";
import { useLatest } from "../hooks/useLatest.js";
import type { DocxViewerProps } from "../types.js";
import { downloadDocx } from "../utils/actions.js";
import { DocxCanvas } from "./DocxCanvas.js";

export function DocxViewer(props: DocxViewerProps) {
  const { source, className, style, viewerRef } = props;
  const { status, buffer, layout, setLayout, options, fail, reload } = useDocxDocument(props);
  const { viewport, scale, navigate, reveal } = useDocxViewport(layout, props);
  const search = useDocxSearch(props, layout?.root, reveal);
  const handle = useLatest({
    search,
    reload,
    navigate,
    reveal,
    source,
    buffer,
    fileName: props.fileName,
  });
  useImperativeHandle(
    viewerRef,
    () => ({
      searchNext: () => handle.current.search.searchNext(),
      searchPrev: () => handle.current.search.searchPrev(),
      goToMatch: (index) => handle.current.search.goToMatch(index),
      clearSearch: () => handle.current.search.clearSearch(),
      reload: () => handle.current.reload(),
      goToPage: (page) => handle.current.navigate(page),
      scrollToOutlineItem: (item) => handle.current.reveal(item.element),
      download(name) {
        const current = handle.current;
        if (current.source && current.buffer)
          downloadDocx(current.buffer, current.source, name ?? current.fileName);
      },
    }),
    [handle],
  );
  return (
    <div
      ref={viewport}
      tabIndex={-1}
      aria-label="Word 正文"
      role="region"
      data-viewer="docx"
      data-scale={scale}
      data-status={status}
      className={className}
      style={{
        position: "relative",
        containerType: "inline-size",
        overflow: "auto",
        overflowAnchor: "none",
        width: "100%",
        height: "100%",
        ...style,
      }}
    >
      {buffer && status !== "error" && (
        <DocxCanvas
          buffer={buffer}
          options={options}
          layout={layout}
          scale={scale}
          renderOverlay={props.renderOverlay}
          onMeasure={setLayout}
          onError={fail}
        />
      )}
    </div>
  );
}
