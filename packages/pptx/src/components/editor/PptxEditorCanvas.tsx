import { usePptxCanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import { usePptxScale } from "../../hooks/usePptxScale.js";
import type { PptxEditorCanvasProps } from "../../types.js";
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
  const canvas = usePptxCanvasGestures(props, scale, viewport);
  return (
    <div
      ref={viewport}
      data-pptx-editor-canvas=""
      data-scale={scale}
      data-slide-id={editor.activeSlideId}
      role="region"
      aria-label="幻灯片编辑区"
      tabIndex={0}
      onKeyDown={canvas.onKeyDown}
      onPointerDownCapture={() => onCanvasPointerDown?.()}
      onContextMenu={(event) => {
        if (onCanvasContextMenu) {
          event.preventDefault();
          onCanvasContextMenu(event);
        }
      }}
      className={className}
      style={{ position: "relative", display: "flex", overflow: "auto", ...style }}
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
          />
          <PptxCanvasOverlay canvas={canvas} scale={scale} />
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
