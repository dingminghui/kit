import type { RefObject } from "react";
import { useMemo } from "react";
import type { OnDrag, OnResize, OnResizeStart, OnRotate } from "react-moveable";
import Moveable from "react-moveable";
import type { CanvasGestures } from "../../../hooks/usePptxCanvasGestures.js";
import type { EditableElement, Geometry, GeometryUpdate } from "../../../types.js";
import { resizeFromAnchor, resizeGroupChild, translatedPosition } from "../../../utils/geometry.js";

interface MoveableControlsProps {
  moveableRef: RefObject<Moveable | null>;
  canvas: CanvasGestures;
  targets: HTMLDivElement[];
  guidelines: HTMLDivElement[];
  scale: number;
  shiftDown: boolean;
}

const snapDirections = {
  top: true,
  left: true,
  bottom: true,
  right: true,
  center: true,
  middle: true,
};

export function PptxMoveableControls({
  moveableRef,
  canvas,
  targets,
  guidelines,
  scale,
  shiftDown,
}: MoveableControlsProps) {
  const { size, transformSnapshot } = canvas;
  const selected = canvas.selected.filter((item) => !item.locked);
  const single = selected.length === 1 ? selected[0] : undefined;
  const keepRatio = shiftDown || single?.type === "image";
  const vertical = useMemo(
    () => [0, (size.width * scale) / 2, size.width * scale],
    [size.width, scale],
  );
  const horizontal = useMemo(
    () => [0, (size.height * scale) / 2, size.height * scale],
    [size.height, scale],
  );

  function startSnapshot() {
    const items = new Map(selected.map((item) => [item.uid, item]));
    // 取消或拖回起点时 React 不会重写值未变的样式，需显式清掉临时变换。
    const styles = targets.map((target) => target.style.cssText);
    transformSnapshot.current = {
      items,
      restore() {
        targets.forEach((target, index) => {
          target.style.cssText = styles[index];
        });
      },
    };
  }

  function baseFor(target: Element) {
    const uid = target.getAttribute("data-pptx-uid");
    if (uid) return transformSnapshot.current?.items.get(uid);
  }

  function prepareResize(event: OnResizeStart) {
    const base = baseFor(event.target);
    if (!base) return;
    if (event.dragStart) event.dragStart.set([0, 0]);
    event.set([base.width * scale, base.height * scale]);
    event.setMin([Math.min(16, base.width) * scale, Math.min(16, base.height) * scale]);
    if (base.height > 0) event.setRatio(base.width / base.height);
  }

  function preview<T extends OnDrag | OnResize | OnRotate>(
    events: T[],
    compute: (base: EditableElement, event: T) => Partial<Geometry>,
  ) {
    const updates: GeometryUpdate[] = [];
    for (const event of events) {
      const base = baseFor(event.target);
      if (!base) continue;
      const next = compute(base, event);
      const { style } = event.target;
      const x = ((next.left ?? base.left) - base.left) * scale;
      const y = ((next.top ?? base.top) - base.top) * scale;
      if (next.width !== undefined) style.width = next.width * scale + "px";
      if (next.height !== undefined) style.height = next.height * scale + "px";
      style.transform = `translate(${x}px, ${y}px) rotate(${next.rotate ?? base.rotate ?? 0}deg)`;
      updates.push({ uid: base.uid, ...next });
    }
    if (updates.length) canvas.previewGeometry(updates);
  }

  function drag(base: EditableElement, event: OnDrag) {
    return translatedPosition(base, event.beforeTranslate, scale);
  }

  function rotate(base: EditableElement, event: OnRotate) {
    const angle = (base.rotate ?? 0) + event.beforeDist;
    return { rotate: ((angle % 360) + 360) % 360 };
  }

  return (
    <Moveable
      ref={moveableRef}
      target={targets.length === 1 ? targets[0] : targets}
      origin={false}
      dragArea={canvas.capabilities.drag}
      draggable={canvas.capabilities.drag}
      resizable={canvas.capabilities.resize}
      rotatable={canvas.capabilities.rotate}
      keepRatio={keepRatio}
      keepRatioFinally
      throttleResize={0}
      checkResizableError={false}
      throttleRotate={shiftDown ? 15 : 0}
      snappable
      snapThreshold={5}
      isDisplaySnapDigit={false}
      snapDirections={snapDirections}
      elementSnapDirections={snapDirections}
      verticalGuidelines={vertical}
      horizontalGuidelines={horizontal}
      elementGuidelines={guidelines}
      onDragStart={(event) => {
        event.set([0, 0]);
        startSnapshot();
      }}
      onDrag={(event) => preview([event], drag)}
      onDragEnd={canvas.commitTransform}
      onDragGroupStart={({ events }) => {
        events.forEach((event) => event.set([0, 0]));
        startSnapshot();
      }}
      onDragGroup={({ events }) => preview(events, drag)}
      onDragGroupEnd={canvas.commitTransform}
      onResizeStart={(event) => {
        startSnapshot();
        prepareResize(event);
      }}
      onResize={(event) =>
        preview([event], (base, { direction, width, height }) =>
          resizeFromAnchor(base, direction, width / scale, height / scale),
        )
      }
      onResizeEnd={canvas.commitTransform}
      onResizeGroupStart={({ events }) => {
        startSnapshot();
        events.forEach(prepareResize);
      }}
      onResizeGroup={({ events }) =>
        preview(events, (base, event) => resizeGroupChild(base, event, scale))
      }
      onResizeGroupEnd={canvas.commitTransform}
      onRotateStart={(event) => {
        event.set(single?.rotate ?? 0);
        startSnapshot();
      }}
      onRotate={(event) => preview([event], rotate)}
      onRotateEnd={canvas.commitTransform}
      onRotateGroupStart={({ events }) => {
        startSnapshot();
        events.forEach((event) => event.set(baseFor(event.target)?.rotate ?? 0));
      }}
      onRotateGroup={({ events }) =>
        preview(events, (base, event) => ({
          ...drag(base, event.drag),
          ...rotate(base, event),
        }))
      }
      onRotateGroupEnd={canvas.commitTransform}
    />
  );
}
