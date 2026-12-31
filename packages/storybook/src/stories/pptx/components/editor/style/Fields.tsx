import type { TextElement } from "@kit/pptx";
import { useState } from "react";
import type { EditorProps } from "../Toolbar.js";
import { applyHexAlpha, extractHexAlpha, toHexColor } from "../toolbar/color.js";

export type TextPanelProps = EditorProps & { item: TextElement };

interface FieldProps<T> {
  label: string;
  value: T;
  onChange: (value: T) => void;
}

export function ColorField({ label, value, onChange }: FieldProps<string>) {
  return (
    <label className="cluster justify-between gap-2 text-xs text-secondary">
      {label}
      <input
        type="color"
        aria-label={label}
        className="h-8 w-12 cursor-pointer rounded-md border border-border bg-card p-0.5 disabled:cursor-default"
        value={toHexColor(value)}
        onChange={(e) => onChange(applyHexAlpha(e.target.value, extractHexAlpha(value)))}
      />
    </label>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
}: FieldProps<number> & { min?: number; max?: number }) {
  const [draft, setDraft] = useState<string>();
  // 部分导入文件未指定阴影模糊半径，解析器会返回空字符串。
  const numericValue = Number(value) || 0;
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-secondary">
      {label}
      <input
        type="number"
        className="field w-full bg-muted text-foreground"
        aria-label={label}
        min={min}
        max={max}
        step="any"
        value={draft ?? Number(numericValue.toFixed(3))}
        onBlur={() => setDraft(undefined)}
        onChange={(e) => {
          const { value, valueAsNumber, validity } = e.target;
          setDraft(value);
          if (validity.valid && Number.isFinite(valueAsNumber)) onChange(valueAsNumber);
        }}
      />
    </label>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
}: FieldProps<T> & { options: Partial<Record<T, string>> }) {
  return (
    <label className="cluster col-span-2 justify-between gap-3 text-xs text-secondary">
      {label}
      <select
        className="field flex-1 text-foreground"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {!Object.hasOwn(options, value) && (
          <option disabled value={value}>
            原有样式
          </option>
        )}
        {Object.keys(options).map((key) => (
          <option key={key} value={key}>
            {options[key as T]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ToggleField({ label, value, onChange }: FieldProps<boolean>) {
  return (
    <label className="cluster col-span-2 gap-2 text-xs">
      <input
        type="checkbox"
        className="size-4 accent-primary"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
