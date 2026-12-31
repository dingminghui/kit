import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type Moveable from "react-moveable";

import type { CanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import type { Geometry, PptxFontMap } from "../../types.js";
import { PptxImageCropper } from "./crop/PptxImageCropper.js";
import { PptxMarqueeSelect } from "./overlay/PptxMarqueeSelect.js";
import { PptxMoveableControls } from "./overlay/PptxMoveableControls.js";
import { PptxInlineTextEditor } from "./PptxInlineTextEditor.js";
import { PptxTableCellEditor } from "./table/PptxTableCellEditor.js";
import { PptxTableResizeHandles } from "./table/PptxTableResizeHandles.js";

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

function resolveProxies(map: Map<string, HTMLDivElement>, ids: string[]) {
  return ids.map((uid) => map.get(uid)).filter((node): node is HTMLDivElement => Boolean(node));
}

export function PptxCanvasOverlay({
  canvas,
  scale,
  fontMap,
}: {
  canvas: CanvasGestures;
  scale: number;
  fontMap?: PptxFontMap;
}) {
  const {
    overlay,
    size,
    scopeItems,
    transformSnapshot,
    selected,
    selectedIds,
    editingElementId,
    editingCell,
    cropElementId,
    activeGroup,
    handlePointerDownCapture,
    handleMouseDownCapture,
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

  const targetIds = selected.filter((item) => !item.locked).map((item) => item.uid);
  const guideIds = scopeItems
    .filter((item) => !selectedIds.includes(item.uid))
    .map((item) => item.uid);
  const targetKey = JSON.stringify(targetIds);
  const guideKey = JSON.stringify(guideIds);

  useLayoutEffect(() => {
    setContainerEl(overlay.current);
  }, [overlay]);

  // Moveable 会按目标数组的引用重建手势，几何预览不能触发重绑。
  useLayoutEffect(() => {
    setTargets(resolveProxies(proxyRefs.current, JSON.parse(targetKey) as string[]));
  }, [targetKey]);
  useLayoutEffect(() => {
    setGuidelines(resolveProxies(proxyRefs.current, JSON.parse(guideKey) as string[]));
  }, [guideKey]);

  useLayoutEffect(() => {
    if (!transformSnapshot.current) moveableRef.current?.updateRect();
  }, [selected, scale, size.width, size.height, targets, transformSnapshot]);

  const editing = selected.find((item) => item.uid === editingElementId);
  const editingTable = editingCell
    ? selected.find((item) => item.uid === editingCell.uid && item.type === "table")
    : undefined;
  const croppingImage = cropElementId
    ? selected.find((item) => item.uid === cropElementId && item.type === "image")
    : undefined;
  const singleTable =
    selected.length === 1 && !selected[0].locked && selected[0].type === "table"
      ? selected[0]
      : undefined;
  const isEditing = Boolean(editingElementId) && canvas.capabilities.inlineText;
  const isCropping = Boolean(croppingImage) && canvas.capabilities.crop;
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
      onPointerDownCapture={handlePointerDownCapture}
      onMouseDownCapture={handleMouseDownCapture}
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
          style={proxyStyle(transformSnapshot.current?.items.get(item.uid) ?? item, scale)}
        />
      ))}

      {activeGroup && <div data-pptx-active-group="" style={proxyStyle(activeGroup, scale)} />}

      {isEditing && (editing?.type === "text" || editing?.type === "shape") && (
        <PptxInlineTextEditor
          key={"edit-" + editing.uid}
          element={editing}
          scale={scale}
          fontMap={fontMap}
          attach={canvas.attachTextEditor}
          onExit={canvas.exitText}
        />
      )}

      {isEditing && editingCell && editingTable?.type === "table" && (
        <PptxTableCellEditor
          key={`cell-${editingCell.uid}-${editingCell.row}-${editingCell.col}`}
          table={editingTable}
          cell={editingCell}
          scale={scale}
          fontMap={fontMap}
          attach={canvas.attachTextEditor}
          onExit={canvas.exitText}
          onMoveCell={canvas.moveTableCellEdit}
        />
      )}

      {isCropping && croppingImage?.type === "image" && (
        <PptxImageCropper
          key={`crop-${croppingImage.uid}`}
          image={croppingImage}
          scale={scale}
          onPreview={canvas.previewImageCrop}
          onFinish={canvas.finishImageCrop}
        />
      )}

      {!isEditing && !isCropping && singleTable && canvas.capabilities.resize && (
        <PptxTableResizeHandles
          table={singleTable}
          scale={scale}
          onPreviewTrack={canvas.previewTableTrack}
          onCommit={canvas.commitTransform}
        />
      )}

      {!isEditing && !isCropping && allowTransform && targets.length > 0 && (
        <PptxMoveableControls
          moveableRef={moveableRef}
          canvas={canvas}
          targets={targets}
          guidelines={guidelines}
          scale={scale}
          shiftDown={shiftDown}
        />
      )}

      {!isEditing && !isCropping && canvas.capabilities.marquee && containerEl && (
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
