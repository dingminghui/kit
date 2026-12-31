import { useEffect, useMemo } from "react";
import { usePptxCanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import { usePptxCanvasZoom } from "../../hooks/usePptxCanvasZoom.js";
import { usePptxClipboard } from "../../hooks/usePptxClipboard.js";
import { usePptxFonts } from "../../hooks/usePptxFonts.js";
import { usePptxScale } from "../../hooks/usePptxScale.js";
import type { PptxEditorCanvasProps } from "../../types.js";
import { collectPresentationFonts } from "../../utils/fonts.js";
import { PptxSlide } from "../slide/PptxSlide.js";
import { PptxCanvasOverlay } from "./PptxCanvasOverlay.js";

export function PptxEditorCanvas(props: PptxEditorCanvasProps) {
  const {
    editor,
    className,
    style,
    visibleElementIds,
    enteringElementIds,
    renderOverlay,
    onCanvasPointerDown,
    onCanvasContextMenu,
  } = props;
  const {
    activeSlide,
    presentation: { size, themeColors },
  } = editor;
  const { scale, viewport } = usePptxScale(size, props);
  const usedFonts = useMemo(
    () => collectPresentationFonts(editor.presentation.usedFonts, editor.presentation.slides),
    [editor.presentation.usedFonts, editor.presentation.slides],
  );
  usePptxFonts(usedFonts, props);
  const canvas = usePptxCanvasGestures(props, scale, viewport);
  const clipboard = usePptxClipboard(editor, scale, canvas.overlay, {
    clipboard: canvas.capabilities.clipboard,
    drop: canvas.capabilities.drop,
  });
  const zoom = usePptxCanvasZoom(viewport, {
    scale,
    minScale: props.minScale,
    maxScale: props.maxScale,
    enableZoom: canvas.capabilities.zoom,
    enablePan: canvas.capabilities.pan,
    disabled: Boolean(editor.editingElementId || editor.cropElementId),
    onScaleChange: props.onScaleChange,
  });
  useEffect(() => {
    const root = viewport.current;
    const handleKeyDown = canvas.onKeyDown;
    if (!root || !handleKeyDown) return;
    root.addEventListener("keydown", handleKeyDown);
    return () => root.removeEventListener("keydown", handleKeyDown);
  }, [viewport, canvas.onKeyDown]);
  return (
    <div
      ref={viewport}
      data-pptx-editor-canvas=""
      data-scale={scale}
      data-slide-id={editor.activeSlideId}
      role="region"
      aria-label="幻灯片编辑区"
      tabIndex={-1}
      onPaste={clipboard.onPaste}
      onDragOver={clipboard.onDragOver}
      onDrop={clipboard.onDrop}
      onPointerDownCapture={(event) => {
        if (zoom.onPointerDownCapture(event)) return;
        onCanvasPointerDown?.();
      }}
      onContextMenu={(event) => {
        if (onCanvasContextMenu) {
          event.preventDefault();
          onCanvasContextMenu(event);
        }
      }}
      className={className}
      style={{
        position: "relative",
        display: "flex",
        overflow: "auto",
        cursor: zoom.cursor,
        ...style,
      }}
    >
      {activeSlide && (
        <div
          style={{
            position: "relative",
            margin: "auto",
            flexShrink: 0,
            width: size.width * scale,
            height: size.height * scale,
          }}
        >
          <PptxSlide
            slide={activeSlide}
            size={size}
            themeColors={themeColors}
            slideNumber={editor.activeSlideIndex + 1}
            scale={scale}
            interactive={false}
            editingId={editor.editingElementId}
            visibleElementIds={visibleElementIds}
            enteringElementIds={enteringElementIds}
            fontMap={props.fontMap}
          />
          <PptxCanvasOverlay canvas={canvas} scale={scale} fontMap={props.fontMap} />
          {renderOverlay && (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 20 }}>
              {renderOverlay({ scale, size })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
