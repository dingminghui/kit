import type { RefObject } from "react";
import { useRef } from "react";
import Moveable from "react-moveable";
import type { CanvasGestures } from "../../../hooks/usePptxCanvasGestures.js";
import type { EditableElement } from "../../../types.js";

interface MoveableControlsProps {
  moveableRef: RefObject<Moveable | null>;
  canvas: CanvasGestures;
  targets: HTMLDivElement[];
  guidelines: HTMLDivElement[];
  scale: number;
  shiftDown: boolean;
}

export function PptxMoveableControls({
  moveableRef,
  canvas,
  targets,
  guidelines,
  scale,
  shiftDown,
}: MoveableControlsProps) {
  const snapshotRef = useRef<EditableElement[]>([]);
  const { size, selected } = canvas;
  const single = selected.length === 1 ? selected[0] : undefined;
  const keepRatio = shiftDown || single?.type === "image";

  function startSnapshot() {
    canvas.transforming.current = true;
    snapshotRef.current = selected;
  }

  return (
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
  );
}
