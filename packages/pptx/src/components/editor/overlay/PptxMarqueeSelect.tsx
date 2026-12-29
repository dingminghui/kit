import type { RefObject } from "react";
import type Moveable from "react-moveable";
import Selecto from "react-selecto";

interface MarqueeSelectProps {
  container: HTMLDivElement;
  moveableRef: RefObject<Moveable | null>;
  selectedCount: number;
  onSelect: (uids: string[]) => void;
}

export function PptxMarqueeSelect({
  container,
  moveableRef,
  selectedCount,
  onSelect,
}: MarqueeSelectProps) {
  return (
    <Selecto
      dragContainer={container}
      selectableTargets={[
        () => Array.from(container.querySelectorAll<HTMLElement>("[data-pptx-selectable]")),
      ]}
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
        if (selectedCount > 0 && moveableRef.current?.isMoveableElement(target)) {
          event.stop();
        }
      }}
      onSelect={(event) => {
        const uids = event.selected
          .map((node) => node.getAttribute("data-pptx-uid"))
          .filter((uid): uid is string => Boolean(uid));
        if (uids.length || event.isDragStartEnd) onSelect(uids);
      }}
    />
  );
}
