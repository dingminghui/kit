import { useCallback, useImperativeHandle, useRef, useState } from "react";
import { isDrawerContainer } from "../../components/ui/SidebarDrawer.js";
import type { PreviewSource } from "../../types.js";
import type { PptxEditorStore } from "../hooks/usePptxEditorStore.js";
import { usePptxEditorStore } from "../hooks/usePptxEditorStore.js";
import { usePptxSearch } from "../hooks/usePptxSearch.js";
import { usePptxViewerKeys } from "../hooks/usePptxViewerKeys.js";
import { usePptxViewport } from "../hooks/usePptxViewport.js";
import type { PptxPresentation, PptxPreviewProps } from "../types.js";
import { downloadPptx, exportAndDownloadPptx } from "../utils/actions.js";
import { exportPptx } from "../utils/exportPptx.js";
import type { AssetRegistry } from "../utils/normalize.js";
import { clamp } from "../utils/source.js";
import { PptxPropertyPanel } from "./editor/panel/PptxPropertyPanel.js";
import { PptxEditorProvider } from "./editor/PptxEditorProvider.js";
import { PptxNotesBar } from "./editor/PptxNotesBar.js";
import { PptxSearchBar } from "./PptxSearchBar.js";
import { PptxSlideList } from "./PptxSlideList.js";
import { PptxSidebar } from "./sidebar/PptxSidebar.js";
import { PptxToolbar } from "./toolbar/PptxToolbar.js";

interface ViewerProps extends PptxPreviewProps {
  source?: PreviewSource;
  assets: AssetRegistry;
  buffer?: ArrayBuffer;
  presentation: PptxPresentation;
}

export function PptxViewer(props: ViewerProps) {
  if (props.editable) return <EditableViewer {...props} />;
  return <Viewer {...props} />;
}

function EditableViewer(props: ViewerProps) {
  const editor = usePptxEditorStore(
    props.presentation,
    props.onDirtyChange,
    props.onPresentationChange,
  );
  useImperativeHandle(
    props.editorRef,
    () => ({
      appendSlide: editor.appendSlide,
      replaceSlide: editor.replaceSlide,
      getPresentation: () => editor.presentation,
      markSaved: editor.markSaved,
      exportPptx: () => exportPptx(editor.presentation, props.assets),
    }),
    [editor.appendSlide, editor.markSaved, editor.presentation, editor.replaceSlide, props.assets],
  );
  return (
    <Viewer
      {...props}
      defaultViewMode={props.defaultViewMode ?? "single"}
      presentation={editor.presentation}
      editor={editor}
    />
  );
}

function Viewer({
  assets,
  editor,
  source,
  fileName,
  onExport,
  onRegenerateSlide,
  buffer,
  presentation,
  defaultSidebarOpen = false,
  defaultViewMode = "continuous",
  defaultFitMode = "auto",
  defaultScale = 1,
  minScale = 0.25,
  maxScale = 3,
  scaleStep = 0.25,
  showToolbar = true,
  onSlideChange,
}: ViewerProps & { editor?: PptxEditorStore }) {
  const container = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(defaultSidebarOpen);
  const [viewMode, setViewMode] = useState(defaultViewMode);
  const [fitMode, setFitMode] = useState(defaultFitMode);
  const [zoom, setZoom] = useState(defaultScale);
  const numSlides = presentation.slides.length;
  const view = usePptxViewport({
    size: presentation.size,
    numSlides,
    viewMode,
    fitMode,
    zoom,
    minScale,
    maxScale,
    onSlideChange,
  });
  const { viewport, slide, navigate, goPrev, goNext, scale } = view;
  const search = usePptxSearch(presentation.slideTexts, viewMode, view);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const handleKeyDown = usePptxViewerKeys({
    numSlides,
    searchInput,
    openSearch,
    goPrev,
    goNext,
    navigate,
  });

  function closeSearch() {
    search.changeQuery("");
    setSearchOpen(false);
    container.current?.focus({ preventScroll: true });
  }

  const handleSidebarNavigate = useCallback(
    (target: number) => {
      navigate(target);
      if (isDrawerContainer(container)) {
        setSidebarOpen(false);
        container.current?.focus({ preventScroll: true });
      }
    },
    [navigate],
  );

  const handleDownload = useCallback(() => {
    if (buffer) {
      downloadPptx(buffer, source, fileName);
      return;
    }
    void exportAndDownloadPptx(presentation, assets, source, fileName);
  }, [assets, buffer, fileName, presentation, source]);

  const content = (
    <div
      data-pptx-viewer=""
      ref={container}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className="@container flex min-h-0 flex-1 flex-col bg-background outline-none"
    >
      {showToolbar && (
        <PptxToolbar
          container={container}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          searchOpen={searchOpen}
          onToggleSearch={() => {
            if (searchOpen) closeSearch();
            else setSearchOpen(true);
          }}
          slide={slide}
          numSlides={numSlides}
          viewMode={viewMode}
          fitMode={fitMode}
          scale={scale}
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
          onDownload={handleDownload}
        />
      )}
      {searchOpen && <PptxSearchBar input={searchInput} search={search} onClose={closeSearch} />}
      <div className="relative flex min-h-0 flex-1">
        {sidebarOpen && (
          <PptxSidebar
            container={container}
            presentation={presentation}
            slide={slide}
            onNavigate={handleSidebarNavigate}
            onClose={() => setSidebarOpen(false)}
          />
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <PptxSlideList
            viewport={viewport}
            presentation={presentation}
            slide={slide}
            viewMode={viewMode}
            scale={scale}
          />
          {editor && <PptxNotesBar />}
        </div>
        {editor && <PptxPropertyPanel />}
      </div>
    </div>
  );
  if (!editor) return content;
  return (
    <PptxEditorProvider
      source={source}
      fileName={fileName}
      onExport={onExport}
      onRegenerateSlide={onRegenerateSlide}
      editor={editor}
      assets={assets}
      view={view}
      container={container}
    >
      {content}
    </PptxEditorProvider>
  );
}
