import { useLayoutEffect, useRef, useState } from "react";
import { isDrawerContainer } from "../../components/ui/SidebarDrawer.js";
import type { PreviewSource } from "../../types.js";
import { useDocxOutline } from "../hooks/useDocxOutline.js";
import { useDocxSearch } from "../hooks/useDocxSearch.js";
import { useDocxViewport } from "../hooks/useDocxViewport.js";
import type { DocxLayout, DocxPreviewProps, DocxRenderOptions } from "../types.js";
import { downloadDocx } from "../utils/actions.js";
import { DocxCanvas } from "./DocxCanvas.js";
import { DocxSearchBar } from "./DocxSearchBar.js";
import { DocxLoadingState } from "./DocxStatus.js";
import { DocxSidebar } from "./sidebar/DocxSidebar.js";
import { DocxToolbar } from "./toolbar/DocxToolbar.js";

interface DocxViewerProps extends DocxPreviewProps {
  source: PreviewSource;
  buffer: ArrayBuffer;
  options: DocxRenderOptions;
  onLoadError: (error: Error) => void;
}

export function DocxViewer(props: DocxViewerProps) {
  const {
    source,
    buffer,
    fileName,
    showToolbar = true,
    defaultSidebarOpen = false,
    scaleStep = 0.25,
    onLoadSuccess,
    onLoadError,
  } = props;
  const [options] = useState(props.options);
  const [layout, setLayout] = useState<DocxLayout>();
  const [sidebarOpen, setSidebarOpen] = useState(defaultSidebarOpen);
  const [searchOpen, setSearchOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const {
    viewport,
    page,
    scale,
    minScale,
    maxScale,
    fitMode,
    setFitMode,
    onZoom,
    navigate,
    reveal,
  } = useDocxViewport(layout, props);
  const items = useDocxOutline(layout);
  const search = useDocxSearch(layout?.root, reveal);
  const loaded = useRef(false);

  useLayoutEffect(() => {
    if (!layout || loaded.current) return;
    loaded.current = true;
    onLoadSuccess?.({ numPages: layout.pages.length });
  }, [layout, onLoadSuccess]);

  function closeSearch() {
    search.changeQuery("");
    setSearchOpen(false);
    container.current?.focus({ preventScroll: true });
  }

  function handleToggleSearch() {
    if (searchOpen) {
      closeSearch();
    } else {
      setSearchOpen(true);
    }
  }

  function handleSidebarNavigate(target: HTMLElement) {
    reveal(target);
    if (isDrawerContainer(container)) setSidebarOpen(false);
  }

  return (
    <div
      ref={container}
      tabIndex={-1}
      className="@container relative flex min-h-0 flex-1 flex-col bg-background outline-none"
      onKeyDown={(event) => {
        if (layout && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
          event.preventDefault();
          setSearchOpen(true);
          searchInput.current?.focus();
          searchInput.current?.select();
        }
      }}
    >
      {layout && showToolbar && (
        <DocxToolbar
          container={container}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          searchOpen={searchOpen}
          onToggleSearch={handleToggleSearch}
          page={page}
          numPages={layout.pages.length}
          fitMode={fitMode}
          scale={scale}
          minScale={minScale}
          maxScale={maxScale}
          scaleStep={scaleStep}
          onNavigate={navigate}
          onFit={setFitMode}
          onZoom={onZoom}
          onDownload={() => downloadDocx(buffer, source, fileName)}
        />
      )}
      {searchOpen && <DocxSearchBar input={searchInput} search={search} onClose={closeSearch} />}
      <div className="relative flex min-h-0 flex-1">
        {layout && sidebarOpen && (
          <DocxSidebar
            container={container}
            items={items}
            page={page}
            onNavigate={handleSidebarNavigate}
            onClose={() => setSidebarOpen(false)}
          />
        )}
        <DocxCanvas
          buffer={buffer}
          options={options}
          layout={layout}
          viewport={viewport}
          scale={scale}
          onMeasure={setLayout}
          onError={onLoadError}
        />
      </div>
      {!layout && (
        <div className="absolute inset-0 flex bg-background">
          <DocxLoadingState />
        </div>
      )}
    </div>
  );
}
