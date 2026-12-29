import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type Moveable from "react-moveable";
import { cn } from "../../../utils/cn.js";
import type { CanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import type { Geometry } from "../../types.js";
import { PptxMarqueeSelect } from "./overlay/PptxMarqueeSelect.js";
import { PptxMoveableControls } from "./overlay/PptxMoveableControls.js";
import { PptxInlineTextEditor } from "./PptxInlineTextEditor.js";

function proxyStyle(rect: Geometry, scale: number) {
  return {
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

  const selectedKey = selectedIds.join(",");
  const scopeKey = scopeItems.map((item) => item.uid).join(",");

  useLayoutEffect(() => {
    setContainerEl(overlay.current);
    const nextTargets = selectedIds
      .map((uid) => proxyRefs.current.get(uid))
      .filter((node): node is HTMLDivElement => Boolean(node));
    const nextGuides = scopeItems
      .filter((item) => !selectedIds.includes(item.uid))
      .map((item) => proxyRefs.current.get(item.uid))
      .filter((node): node is HTMLDivElement => Boolean(node));
    setTargets(nextTargets);
    setGuidelines(nextGuides);
  }, [overlay, selectedKey, scopeKey, selectedIds, scopeItems]);

  useLayoutEffect(() => {
    moveableRef.current?.updateRect();
  }, [selected, scale, size.width, size.height, targets]);

  const editing = selected.find((item) => item.uid === editingElementId);
  const isEditing = Boolean(editingElementId);

  return (
    <div
      ref={overlay}
      role="group"
      aria-label="幻灯片编辑画布"
      data-editing-id={editingElementId ?? undefined}
      className="absolute inset-0 z-10 touch-none select-none [--moveable-color:var(--primary)]"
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
          className={cn("pointer-events-none absolute", !item.locked && "pptx-selectable")}
          style={proxyStyle(item, scale)}
        />
      ))}

      {activeGroup && (
        <div
          className="pointer-events-none absolute border border-dashed border-primary/60"
          style={proxyStyle(activeGroup, scale)}
        />
      )}

      {(editing?.type === "text" || editing?.type === "shape") && (
        <PptxInlineTextEditor
          key={"edit-" + editing.uid}
          element={editing}
          scale={scale}
          attach={canvas.session.attach}
          onExit={canvas.exitText}
        />
      )}

      {!isEditing && targets.length > 0 && (
        <PptxMoveableControls
          moveableRef={moveableRef}
          canvas={canvas}
          targets={targets}
          guidelines={guidelines}
          scale={scale}
          shiftDown={shiftDown}
        />
      )}

      {!isEditing && containerEl && (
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
