import type { PDFDocumentProxy } from "pdfjs-dist";
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { isDrawerContainer } from "../../components/ui/SidebarDrawer.js";
import type { PreviewSource } from "../../types.js";
import { usePdfSearch } from "../hooks/usePdfSearch.js";
import { usePdfViewport } from "../hooks/usePdfViewport.js";
import type { PdfPageSize, PdfPreviewProps, PdfRotation } from "../types.js";
import { downloadPdf } from "../utils/actions.js";
import { clamp, getPageScale } from "../utils/source.js";
import { PdfPageList } from "./PdfPageList.js";
import { PdfSearchBar } from "./PdfSearchBar.js";
import { PdfSidebar } from "./sidebar/PdfSidebar.js";
import { PdfToolbar } from "./toolbar/PdfToolbar.js";

export interface PdfViewerProps extends PdfPreviewProps {
  source: PreviewSource;
  pdf: PDFDocumentProxy;
  /** 供外层 `<Document onItemClick>` 调用的跳页引用 */
  navigateRef: RefObject<((page: number) => void) | null>;
}

const A4_FALLBACK: PdfPageSize = { width: 595, height: 842, rotation: 0 };

export function PdfViewer(props: PdfViewerProps) {
  const {
    pdf,
    defaultSidebarOpen = false,
    defaultSidebarTab = "thumbnails",
    overscan,
    navigateRef,
    defaultViewMode = "continuous",
    defaultFitMode = "auto",
    defaultScale = 1,
    minScale = 0.25,
    maxScale = 3,
    scaleStep = 0.25,
    showToolbar = true,
    renderTextLayer = true,
    renderAnnotationLayer = true,
    onPageChange,
    onLoadError,
  } = props;

  const { numPages } = pdf;
  const [sidebarOpen, setSidebarOpen] = useState(defaultSidebarOpen);
  const [tab, setTab] = useState(defaultSidebarTab);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState(defaultViewMode);
  const [fitMode, setFitMode] = useState(defaultFitMode);
  const [zoom, setZoom] = useState(defaultScale);
  const [rotation, setRotation] = useState<PdfRotation>(0);
  const [sizes, setSizes] = useState<Record<number, PdfPageSize>>({});

  const rememberSize = useCallback((number: number, value: PdfPageSize) => {
    setSizes((prev) => (prev[number] ? prev : { ...prev, [number]: value }));
  }, []);

  const estimate = sizes[1] ?? A4_FALLBACK;
  const { viewport, size, page, navigate, renderStart, renderEnd } = usePdfViewport({
    numPages,
    viewMode,
    rotation,
    zoom,
    fitMode,
    sizes,
    overscan,
    onPageChange,
  });

  const search = usePdfSearch(pdf, navigate, viewport);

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

  // 将跳页能力暴露给外层 Document（用于 PDF 内部目录/锚点链接点击跳页）
  useLayoutEffect(() => {
    navigateRef.current = navigate;
    return () => {
      navigateRef.current = null;
    };
  }, [navigateRef, navigate]);

  function scaleFor(number: number) {
    return getPageScale(
      sizes[number] ?? estimate,
      size,
      rotation,
      fitMode,
      zoom,
      minScale,
      maxScale,
    );
  }

  const pages = viewMode === "single" ? [page] : Array.from({ length: numPages }, (_, i) => i + 1);

  function handleSidebarNavigate(targetPage: number) {
    navigate(targetPage);
    if (isDrawerContainer(container)) setSidebarOpen(false);
  }

  return (
    <div
      ref={container}
      tabIndex={-1}
      className="@container flex min-h-0 flex-1 flex-col bg-background outline-none"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
          event.preventDefault();
          setSearchOpen(true);
          searchInput.current?.focus();
          searchInput.current?.select();
        }
      }}
    >
      {showToolbar && (
        <PdfToolbar
          container={container}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          searchOpen={searchOpen}
          onToggleSearch={handleToggleSearch}
          page={page}
          numPages={numPages}
          viewMode={viewMode}
          fitMode={fitMode}
          scale={scaleFor(page)}
          minScale={minScale}
          maxScale={maxScale}
          scaleStep={scaleStep}
          onNavigate={navigate}
          onViewMode={setViewMode}
          onFit={setFitMode}
          onZoom={(value) => {
            setFitMode("custom");
            setZoom(clamp(value, minScale, maxScale));
          }}
          onRotate={() => setRotation((value) => ((value + 90) % 360) as PdfRotation)}
          onDownload={() => void downloadPdf(props)}
        />
      )}

      {searchOpen && <PdfSearchBar input={searchInput} search={search} onClose={closeSearch} />}

      <div className="relative flex min-h-0 flex-1">
        {sidebarOpen && (
          <PdfSidebar
            container={container}
            pdf={pdf}
            page={page}
            rotation={rotation}
            estimate={estimate}
            tab={tab}
            onTab={setTab}
            onNavigate={handleSidebarNavigate}
            onClose={() => setSidebarOpen(false)}
          />
        )}
        <PdfPageList
          viewport={viewport}
          pages={pages}
          page={page}
          viewMode={viewMode}
          rotation={rotation}
          sizes={sizes}
          estimate={estimate}
          renderStart={renderStart}
          renderEnd={renderEnd}
          renderTextLayer={renderTextLayer}
          renderAnnotationLayer={renderAnnotationLayer}
          highlights={search.highlights}
          activeMatch={search.active}
          scaleFor={scaleFor}
          onMeasure={rememberSize}
          onRevealMatch={search.reveal}
          onLoadError={onLoadError}
        />
      </div>
    </div>
  );
}
