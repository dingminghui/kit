import type { PptxFontMap } from "@kit/pptx";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { SlideThumb } from "../SlideThumb.js";
import type { EditorProps } from "./Toolbar.js";

export function Slides({ editor, fontMap }: EditorProps & { fontMap?: PptxFontMap }) {
  const i = editor.activeSlideIndex;
  return (
    <aside className="rail flex flex-col gap-3 px-2">
      <div className="cluster justify-center">
        <ToolbarButton icon={Plus} label="新增页" onClick={() => editor.addSlide()} />
        <ToolbarButton icon={Copy} label="复制页" onClick={() => editor.duplicateSlide(i)} />
        <ToolbarButton
          icon={Trash2}
          label="删除页"
          disabled={editor.numSlides < 2}
          onClick={() => editor.deleteSlide(i)}
        />
        <ToolbarButton
          icon={ArrowUp}
          label="上移页"
          disabled={!i}
          onClick={() => editor.reorderSlide(i, i - 1)}
        />
        <ToolbarButton
          icon={ArrowDown}
          label="下移页"
          disabled={i >= editor.numSlides - 1}
          onClick={() => editor.reorderSlide(i, i + 1)}
        />
      </div>
      <div className="overflow-y-auto">
        {editor.presentation.slides.map((slide, index) => (
          <SlideThumb
            key={slide.slideId}
            doc={editor.presentation}
            page={index + 1}
            slide={slide}
            active={i === index}
            go={() => editor.setActiveSlide(index)}
            fontMap={fontMap}
          />
        ))}
      </div>
    </aside>
  );
}
