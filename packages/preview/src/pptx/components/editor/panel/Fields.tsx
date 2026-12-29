import type { ReactNode } from "react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-border p-4">
      <h3 className="font-medium">{title}</h3>
      {children}
    </section>
  );
}

interface NumberProps {
  label: string;
  value: number;
  min?: number;
  onChange: (value: number) => void;
}

export function NumberField({ label, value, min, onChange }: NumberProps) {
  const [draft, setDraft] = useState<string>();
  return (
    <label className="flex min-w-0 items-center gap-1.5 rounded-md border border-input bg-background px-2 focus-within:ring-2 focus-within:ring-ring">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <input
        type="number"
        aria-label={label}
        className="h-8 min-w-0 flex-1 text-right tabular-nums outline-none"
        min={min}
        step="any"
        value={draft ?? Number(value.toFixed(2))}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={() => {
          setDraft(undefined);
          if (!draft || !Number.isFinite(Number(draft))) return;
          const next = Math.max(min ?? -Infinity, Number(draft));
          if (next !== value) onChange(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            event.stopPropagation();
            setDraft(undefined);
          }
        }}
      />
    </label>
  );
}

interface ColorProps {
  label: string;
  value?: string;
  colors?: string[];
  onChange: (value: string) => void;
}

function hex(value: string) {
  if (/^#[a-f0-9]{6}$/i.test(value)) return value;
  if (typeof document === "undefined" || !value) return;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = value;
  if (/^#[a-f0-9]{6}$/i.test(ctx.fillStyle)) return ctx.fillStyle;
}

export function ColorField({ label, value, colors = [], onChange }: ColorProps) {
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const node = input.current;
    if (!node) return;
    // 原生颜色面板连续预览时只在确认颜色后提交一次。
    function commit() {
      if (node) onChange(node.value);
    }
    node.addEventListener("change", commit);
    return () => node.removeEventListener("change", commit);
  }, [onChange]);
  const current = useMemo(() => hex(value ?? ""), [value]);
  return (
    <div className="space-y-2">
      <label className="flex items-center justify-between gap-2">
        <span>{label}</span>
        <input
          key={current}
          type="color"
          ref={input}
          aria-label={label}
          defaultValue={current}
          className="h-7 w-12 cursor-pointer rounded border border-input bg-background px-1"
        />
      </label>
      {colors.length > 0 && <ThemeSwatches label={label} colors={colors} onChange={onChange} />}
    </div>
  );
}

export function ThemeSwatches({
  label,
  colors,
  onChange,
}: Required<Pick<ColorProps, "label" | "colors" | "onChange">>) {
  return (
    <div className="flex flex-wrap gap-1.5" onMouseDown={(event) => event.preventDefault()}>
      {colors.map((color, index) => (
        <ToolbarButton
          key={index}
          className="size-5 min-w-5 rounded-sm p-0"
          label={`${label}，主题色 ${index + 1}`}
          onClick={() => onChange(color)}
        >
          <span
            className="size-full rounded-sm border border-border"
            style={{ backgroundColor: color }}
          />
        </ToolbarButton>
      ))}
    </div>
  );
}
