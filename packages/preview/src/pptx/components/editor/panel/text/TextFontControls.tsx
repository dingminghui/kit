import { LINE_HEIGHT_OPTIONS } from "./textStyleOptions.js";

interface TextFontControlsProps {
  fonts: string[];
  fontFamily: string;
  lineHeight: string;
  onFontChange: (value: string) => void;
  onLineHeightChange: (value: string) => void;
}

export function TextFontControls({
  fonts,
  fontFamily,
  lineHeight,
  onFontChange,
  onLineHeightChange,
}: TextFontControlsProps) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="flex min-w-0 flex-col gap-1">
        <span className="text-xs text-muted-foreground">字体</span>
        <select
          aria-label="字体"
          value={fontFamily}
          onChange={(event) => onFontChange(event.currentTarget.value)}
          className="h-8 min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">默认字体</option>
          {fontFamily && !fonts.includes(fontFamily) && (
            <option value={fontFamily}>{fontFamily}</option>
          )}
          {fonts.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-0 flex-col gap-1">
        <span className="text-xs text-muted-foreground">行距</span>
        <select
          aria-label="行距"
          value={lineHeight}
          onChange={(event) => onLineHeightChange(event.currentTarget.value)}
          className="h-8 min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {LINE_HEIGHT_OPTIONS.map((option) => (
            <option key={option.value || "default"} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
