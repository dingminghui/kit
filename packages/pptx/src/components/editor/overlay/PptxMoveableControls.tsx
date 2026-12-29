import type { RefObject } from "react";
import { useRef } from "react";
import Moveable from "react-moveable";
import type { CanvasGestures } from "../../../hooks/usePptxCanvasGestures.js";
import type { EditableElement, Point, Rect } from "../../../types.js";
import {
  center,
  rotateElementsGroup,
  scaleElementsGroup,
  unionBounds,
} from "../../../utils/geometry.js";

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
  const groupBoxRef = useRef<Rect | null>(null);
  const groupOriginRef = useRef<Point | null>(null);
  const { size } = canvas;
  const selected = canvas.selected.filter((item) => !item.locked);
  const single = selected.length === 1 ? selected[0] : undefined;
  const keepRatio = shiftDown || single?.type === "image";

  function startSnapshot() {
    canvas.transforming.current = true;
    snapshotRef.current = selected;
    const box = unionBounds(selected);
    groupBoxRef.current = box;
    groupOriginRef.current = center(box);
  }

  return (
    <Moveable
      ref={moveableRef}
      target={targets.length === 1 ? targets[0] : targets}
      origin={false}
      dragArea={canvas.capabilities.drag}
      draggable={canvas.capabilities.drag}
      resizable={canvas.capabilities.resize && targets.length >= 1}
      rotatable={canvas.capabilities.rotate && targets.length >= 1}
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
        canvas.previewGeometry([
          {
            uid: base.uid,
            left: base.left + dist[0] / scale,
            top: base.top + dist[1] / scale,
          },
        ]);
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
        if (updates.length) canvas.previewGeometry(updates);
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
        canvas.previewGeometry([
          {
            uid: base.uid,
            left: base.left + drag.beforeTranslate[0] / scale,
            top: base.top + drag.beforeTranslate[1] / scale,
            width: nextWidth,
            height: nextHeight,
          },
        ]);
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
        canvas.previewGeometry([{ uid: base.uid, rotate: nextRotate }]);
      }}
      onRotateEnd={() => canvas.commitTransform()}
      onResizeGroupStart={(event) => {
        event.events.forEach((ev) => {
          if (ev.dragStart) ev.dragStart.set([0, 0]);
        });
        startSnapshot();
      }}
      onResizeGroup={({ events }) => {
        const beforeBox = groupBoxRef.current;
        if (!beforeBox || !events.length) return;
        const baseMap = new Map(snapshotRef.current.map((item) => [item.uid, item]));
        let minL = Infinity;
        let minT = Infinity;
        let maxR = -Infinity;
        let maxB = -Infinity;
        for (const ev of events) {
          const uid = ev.target.getAttribute("data-pptx-uid");
          const base = uid ? baseMap.get(uid) : undefined;
          if (!base) continue;
          const left = base.left + ev.drag.beforeTranslate[0] / scale;
          const top = base.top + ev.drag.beforeTranslate[1] / scale;
          const width = Math.max(16, ev.width / scale);
          const height = Math.max(16, ev.height / scale);
          minL = Math.min(minL, left);
          minT = Math.min(minT, top);
          maxR = Math.max(maxR, left + width);
          maxB = Math.max(maxB, top + height);
        }
        if (!Number.isFinite(minL)) return;
        const afterBox: Rect = {
          left: minL,
          top: minT,
          width: Math.max(16, maxR - minL),
          height: Math.max(16, maxB - minT),
        };
        canvas.previewGeometry(scaleElementsGroup(snapshotRef.current, beforeBox, afterBox));
      }}
      onResizeGroupEnd={() => canvas.commitTransform()}
      onRotateGroupStart={(event) => {
        event.events.forEach((ev) => ev.set(0));
        startSnapshot();
      }}
      onRotateGroup={({ events }) => {
        const origin = groupOriginRef.current;
        const first = events[0];
        if (!origin || !first) return;
        canvas.previewGeometry(
          rotateElementsGroup(snapshotRef.current, origin, first.beforeRotate),
        );
      }}
      onRotateGroupEnd={() => canvas.commitTransform()}
    />
  );
}
