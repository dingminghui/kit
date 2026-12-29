import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Moveable from "react-moveable";
import Selecto from "react-selecto";
import type { CanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import type { EditableElement, Geometry } from "../../types.js";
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
  const snapshotRef = useRef<EditableElement[]>([]);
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
  const single = selected.length === 1 ? selected[0] : undefined;
  const keepRatio = shiftDown || single?.type === "image";

  function startSnapshot() {
    canvas.transforming.current = true;
    snapshotRef.current = selected;
  }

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
          className="pptx-selectable pointer-events-none absolute"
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
        <Moveable
          ref={moveableRef}
          target={targets.length === 1 ? targets[0] : targets}
          origin={false}
          dragArea
          draggable
          resizable={targets.length === 1}
          rotatable={targets.length === 1}
          keepRatio={keepRatio}
          throttleRotate={shiftDown ? 15 : 0}
          snappable
          snapThreshold={5}
          isDisplaySnapDigit={false}
          snapDirections={{
            top: true,
            left: true,
            bottom: true,
            right: true,
            center: true,
            middle: true,
          }}
          elementSnapDirections={{
            top: true,
            left: true,
            bottom: true,
            right: true,
            center: true,
            middle: true,
          }}
          verticalGuidelines={[0, (size.width * scale) / 2, size.width * scale]}
          horizontalGuidelines={[0, (size.height * scale) / 2, size.height * scale]}
          elementGuidelines={guidelines}
          onDragStart={(event) => {
            event.set([0, 0]);
            startSnapshot();
          }}
          onDrag={({ dist }) => {
            const base = snapshotRef.current[0];
            if (!base) return;
            canvas.previewGeometry(
              [
                {
                  uid: base.uid,
                  left: base.left + dist[0] / scale,
                  top: base.top + dist[1] / scale,
                },
              ],
              snapshotRef.current,
            );
          }}
          onDragEnd={() => canvas.commitTransform()}
          onDragGroupStart={(event) => {
            event.events.forEach((ev) => ev.set([0, 0]));
            startSnapshot();
          }}
          onDragGroup={({ events }) => {
            const baseMap = new Map(snapshotRef.current.map((item) => [item.uid, item]));
            const updates = events.flatMap((ev) => {
              const uid = ev.target.getAttribute("data-pptx-uid");
              const base = uid ? baseMap.get(uid) : undefined;
              if (!base) return [];
              return [
                {
                  uid: base.uid,
                  left: base.left + ev.dist[0] / scale,
                  top: base.top + ev.dist[1] / scale,
                },
              ];
            });
            if (updates.length) canvas.previewGeometry(updates, snapshotRef.current);
          }}
          onDragGroupEnd={() => canvas.commitTransform()}
          onResizeStart={(event) => {
            if (event.dragStart) event.dragStart.set([0, 0]);
            startSnapshot();
          }}
          onResize={({ width, height, drag }) => {
            const base = snapshotRef.current[0];
            if (!base) return;
            const nextWidth = Math.max(16, width / scale);
            const nextHeight = Math.max(16, height / scale);
            canvas.previewGeometry(
              [
                {
                  uid: base.uid,
                  left: base.left + drag.beforeTranslate[0] / scale,
                  top: base.top + drag.beforeTranslate[1] / scale,
                  width: nextWidth,
                  height: nextHeight,
                },
              ],
              snapshotRef.current,
            );
          }}
          onResizeEnd={() => canvas.commitTransform()}
          onRotateStart={(event) => {
            event.set(single?.rotate ?? 0);
            startSnapshot();
          }}
          onRotate={({ beforeRotate }) => {
            const base = snapshotRef.current[0];
            if (!base) return;
            const nextRotate = ((beforeRotate % 360) + 360) % 360;
            canvas.previewGeometry([{ uid: base.uid, rotate: nextRotate }], snapshotRef.current);
          }}
          onRotateEnd={() => canvas.commitTransform()}
        />
      )}

      {!isEditing && containerEl && (
        <Selecto
          dragContainer={containerEl}
          selectableTargets={[".pptx-selectable"]}
          hitRate={0}
          selectByClick={false}
          selectFromInside={false}
          toggleContinueSelect={["shift"]}
          onDragStart={(event) => {
            const target = event.inputEvent.target;
            if (target instanceof HTMLElement && target.closest(".moveable-control-box")) {
              event.stop();
              return;
            }
            if (selectedIds.length > 0 && moveableRef.current?.isMoveableElement(target)) {
              event.stop();
            }
          }}
          onSelect={(event) => {
            const uids = event.selected
              .map((node) => node.getAttribute("data-pptx-uid"))
              .filter((uid): uid is string => Boolean(uid));
            if (uids.length || event.isDragStartEnd) canvas.select(uids);
          }}
        />
      )}
    </div>
  );
}
