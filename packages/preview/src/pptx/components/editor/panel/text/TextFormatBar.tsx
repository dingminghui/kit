import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import { ThemeSwatches } from "../Fields.js";
import type { TextFormat } from "./textStyleOptions.js";
import { TEXT_ALIGNMENTS, TEXT_MARKS, VERTICAL_ALIGNMENTS } from "./textStyleOptions.js";

interface TextFormatBarProps {
  themeColors: string[];
  activeMarks: boolean[];
  align: string;
  vAlign: string;
  onApply: (format: TextFormat) => void;
  onVerticalAlign: (value: string) => void;
}

export function TextFormatBar({
  themeColors,
  activeMarks,
  align,
  vAlign,
  onApply,
  onVerticalAlign,
}: TextFormatBarProps) {
  return (
    <div onMouseDown={(event) => event.preventDefault()} className="space-y-2">
      <ThemeSwatches
        label="字色"
        colors={themeColors}
        onChange={(color) => onApply((chain) => chain.setColor(color))}
      />
      <div className="flex flex-wrap gap-1">
        {TEXT_MARKS.map(([name, label, Icon, format], index) => (
          <ToolbarButton
            key={name}
            label={label}
            active={activeMarks[index]}
            onClick={() => onApply(format)}
          >
            <Icon />
          </ToolbarButton>
        ))}
      </div>
      <div className="flex flex-wrap gap-0.5">
        {TEXT_ALIGNMENTS.map(([value, label, Icon]) => (
          <ToolbarButton
            key={value}
            label={label}
            active={align === value}
            onClick={() => onApply((chain) => chain.setTextAlign(value))}
          >
            <Icon />
          </ToolbarButton>
        ))}
        <span className="mx-1 h-5 w-px self-center bg-border" />
        {VERTICAL_ALIGNMENTS.map(([value, label, Icon]) => (
          <ToolbarButton
            key={value}
            label={label}
            active={vAlign === value}
            onClick={() => onVerticalAlign(value)}
          >
            <Icon />
          </ToolbarButton>
        ))}
      </div>
    </div>
  );
}
