import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import type { LocalImage } from "../../types.js";
import { imageSize } from "../../utils/insert.js";
import type { AssetRegistry } from "../../utils/normalize.js";

interface PickerProps {
  assets: AssetRegistry;
  label: string;
  onImage: (image: LocalImage) => void;
}

export function ImagePicker({ assets, label, onImage }: PickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  async function read(file: File) {
    setError(false);
    const { url } = assets.registerBlob(file);
    try {
      const size = await imageSize(url);
      if (input.current) onImage({ ...size, url });
    } catch {
      setError(true);
    }
  }
  return (
    <>
      <ToolbarButton
        label={label}
        className="w-full justify-start gap-2"
        onClick={() => input.current?.click()}
      >
        <ImagePlus />
        {label}
      </ToolbarButton>
      <input
        type="file"
        accept="image/*"
        hidden
        ref={input}
        aria-label="选择本地图片"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void read(file);
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          无法读取图片，请重新选择
        </p>
      )}
    </>
  );
}
