import { FlipHorizontal, FlipVertical, Ratio } from "lucide-react";
import { useEffect, useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { EditableElement } from "../../../types.js";
import { imageSource } from "../../../utils/fill.js";
import { imageSize } from "../../../utils/insert.js";
import { ImagePicker } from "../ImagePicker.js";
import type { Workspace } from "../PptxEditorProvider.js";
import { Section } from "./Fields.js";

export function ImageSection({
  item,
  workspace,
}: {
  item: Extract<EditableElement, { type: "image" }>;
  workspace: Workspace;
}) {
  const { uid } = item;
  const src = imageSource(item.blob, item.base64);
  const [ratio, setRatio] = useState<number>();
  useEffect(() => {
    setRatio(undefined);
    if (!src) return;
    let cancelled = false;
    void imageSize(src).then(
      ({ width, height }) => {
        if (!cancelled) setRatio(height / width);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [src]);
  return (
    <Section title="图片">
      <ImagePicker
        label="替换图片"
        assets={workspace.assets}
        onImage={({ url }) =>
          workspace.update(uid, { blob: url, base64: "", ref: "", rect: undefined })
        }
      />
      <div className="flex gap-1">
        <ToolbarButton
          label="水平翻转"
          active={item.isFlipH}
          onClick={() => workspace.update(uid, { isFlipH: !item.isFlipH })}
        >
          <FlipHorizontal />
        </ToolbarButton>
        <ToolbarButton
          label="垂直翻转"
          active={item.isFlipV}
          onClick={() => workspace.update(uid, { isFlipV: !item.isFlipV })}
        >
          <FlipVertical />
        </ToolbarButton>
        <ToolbarButton
          label="重置原始比例"
          className="gap-1"
          disabled={!ratio}
          onClick={() => {
            if (ratio) workspace.update(uid, { height: item.width * ratio, rect: undefined });
          }}
        >
          <Ratio />
          重置比例
        </ToolbarButton>
      </div>
    </Section>
  );
}
