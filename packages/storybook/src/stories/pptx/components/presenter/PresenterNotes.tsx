import type { PptxSlideData } from "@kit/pptx";

export function PresenterNotes({
  slide,
  index,
  total,
}: {
  slide: PptxSlideData;
  index: number;
  total: number;
}) {
  const note = slide.note?.trim();
  return (
    <div className="border-border bg-card text-foreground border-t px-4 py-3 text-xs">
      <div className="text-secondary mb-1 flex items-center justify-between font-medium">
        <span>演讲者备注</span>
        <span>
          第 {index + 1} / {total} 页
        </span>
      </div>
      <p className="text-foreground m-0 whitespace-pre-wrap leading-relaxed">
        {note || "本页暂无演讲者备注"}
      </p>
    </div>
  );
}
