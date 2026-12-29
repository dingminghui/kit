import type { PptxRevealCursor } from "@kit/pptx";

export function AiCursorOverlay({
  cursor,
  scale,
}: {
  cursor: PptxRevealCursor | null;
  scale: number;
}) {
  if (!cursor) return null;
  const boxLeft = cursor.left * scale;
  const boxTop = cursor.top * scale;
  const boxWidth = Math.max(cursor.width * scale, 12);
  const boxHeight = Math.max(cursor.height * scale, 12);
  const pointerX = cursor.x * scale;
  const pointerY = cursor.y * scale;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
      <div
        className="border-primary/70 bg-primary/10 absolute rounded-sm border-2 transition-[left,top,width,height] duration-300 ease-out"
        style={{
          left: boxLeft,
          top: boxTop,
          width: boxWidth,
          height: boxHeight,
        }}
      />
      <div
        className="absolute top-0 left-0 will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: `translate3d(${pointerX}px, ${pointerY}px, 0)`,
        }}
      >
        <span className="bg-primary/25 absolute -top-2 -left-2 size-5 animate-ping rounded-full" />
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          className="relative drop-shadow-sm"
        >
          <path
            d="M4 3L19.5 11.2L12.6 13.3L9.4 20L4 3Z"
            fill="var(--color-primary)"
            stroke="var(--color-card)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
        <div className="bg-primary text-card mt-0.5 ml-4 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shadow-md">
          <span>{cursor.label}</span>
          <span className="opacity-80">
            {cursor.step}/{cursor.totalSteps}
          </span>
        </div>
      </div>
    </div>
  );
}
