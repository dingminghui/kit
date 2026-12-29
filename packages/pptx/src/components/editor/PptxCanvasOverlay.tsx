import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type Moveable from "react-moveable";

import type { CanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import type { Geometry } from "../../types.js";
import { PptxMarqueeSelect } from "./overlay/PptxMarqueeSelect.js";
import { PptxMoveableControls } from "./overlay/PptxMoveableControls.js";
import { PptxInlineTextEditor } from "./PptxInlineTextEditor.js";

function proxyStyle(rect: Geometry, scale: number) {
  return {
    pointerEvents: "none" as const,
    position: "absolute" as const,
    left: rect.left * scale,
    top: rect.top * scale,
    width: Math.max(rect.width * scale, 1),
    height: Math.max(rect.height * scale, 1),
    transform: `rotate(${rect.rotate ?? 0}deg)`,
  };
}

export function PptxCanvasOverlay({ canvas, scale }: { canvas: CanvasGestures; scale: number }) {
  const {
    overlay,
    size,
    scopeItems,
    selected,
    selectedIds,
    editingElementId,
    activeGroup,
    handlePointerDown,
    doubleClick,
  } = canvas;
  const moveableRef = useRef<Moveable>(null);
  const proxyRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [shiftDown, setShiftDown] = useState(false);
  const [targets, setTargets] = useState<HTMLDivElement[]>([]);
  const [guidelines, setGuidelines] = useState<HTMLDivElement[]>([]);
  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      setShiftDown(event.shiftKey);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, []);

  useLayoutEffect(() => {
    setContainerEl(overlay.current);
    const nextTargets = selected
      .filter((item) => !item.locked)
      .map((item) => proxyRefs.current.get(item.uid))
      .filter((node): node is HTMLDivElement => Boolean(node));
    const nextGuides = scopeItems
      .filter((item) => !selectedIds.includes(item.uid))
      .map((item) => proxyRefs.current.get(item.uid))
      .filter((node): node is HTMLDivElement => Boolean(node));
    setTargets(nextTargets);
    setGuidelines(nextGuides);
  }, [overlay, selectedIds, scopeItems, selected]);

  useLayoutEffect(() => {
    moveableRef.current?.updateRect();
  }, [selected, scale, size.width, size.height, targets]);

  const editing = selected.find((item) => item.uid === editingElementId);
  const isEditing = Boolean(editingElementId) && canvas.capabilities.inlineText;
  const allowTransform =
    canvas.capabilities.drag || canvas.capabilities.resize || canvas.capabilities.rotate;

  return (
    <div
      ref={overlay}
      role="group"
      aria-label="幻灯片编辑画布"
      data-editing-id={isEditing ? (editingElementId ?? undefined) : undefined}
      data-pptx-overlay=""
      style={{ position: "absolute", inset: 0, touchAction: "none", userSelect: "none" }}
      onContextMenu={canvas.contextMenu}
      onPointerDown={handlePointerDown}
      onDoubleClick={doubleClick}
    >
      {scopeItems.map((item) => (
        <div
          key={item.uid}
          ref={(node) => {
            if (node) proxyRefs.current.set(item.uid, node);
            else proxyRefs.current.delete(item.uid);
          }}
          data-pptx-uid={item.uid}
          data-pptx-selectable={item.locked ? undefined : ""}
          style={proxyStyle(item, scale)}
        />
      ))}

      {activeGroup && <div data-pptx-active-group="" style={proxyStyle(activeGroup, scale)} />}

      {isEditing && (editing?.type === "text" || editing?.type === "shape") && (
        <PptxInlineTextEditor
          key={"edit-" + editing.uid}
          element={editing}
          scale={scale}
          attach={canvas.attachTextEditor}
          onExit={canvas.exitText}
        />
      )}

      {!isEditing && allowTransform && targets.length > 0 && (
        <PptxMoveableControls
          moveableRef={moveableRef}
          canvas={canvas}
          targets={targets}
          guidelines={guidelines}
          scale={scale}
          shiftDown={shiftDown}
        />
      )}

      {!isEditing && canvas.capabilities.marquee && containerEl && (
        <PptxMarqueeSelect
          container={containerEl}
          moveableRef={moveableRef}
          selectedCount={selectedIds.length}
          onSelect={canvas.select}
        />
      )}
    </div>
  );
}
