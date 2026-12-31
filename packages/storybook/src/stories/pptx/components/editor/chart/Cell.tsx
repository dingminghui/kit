export function Cell({
  label,
  value,
  commit,
  color = false,
  allowEmpty = false,
  min,
  max,
  step = "any",
}: {
  label: string;
  value: string | number;
  commit: (value: string) => void;
  color?: boolean;
  allowEmpty?: boolean;
  min?: number;
  max?: number;
  step?: number | "any";
}) {
  const numeric = typeof value === "number";
  return (
    <input
      key={value}
      className="field w-full px-1 tabular-nums"
      aria-label={label}
      type={numeric ? "number" : "text"}
      min={min}
      max={max}
      step={numeric ? step : undefined}
      defaultValue={value}
      pattern={color ? "#?[0-9a-fA-F]{6}" : undefined}
      title={color ? "请输入六位十六进制颜色值" : undefined}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape") event.currentTarget.value = String(value);
        if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
      }}
      onBlur={({ currentTarget: input }) => {
        const next = input.value.trim();
        if (
          (!allowEmpty && !next) ||
          !input.validity.valid ||
          (numeric && !Number.isFinite(input.valueAsNumber))
        ) {
          input.value = String(value);
          return;
        }
        input.value = String(value);
        if (next !== String(value)) commit(next);
      }}
    />
  );
}
