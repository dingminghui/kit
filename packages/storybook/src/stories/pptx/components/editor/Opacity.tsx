export function Opacity({
  name,
  opacity,
  change,
}: {
  name: string;
  opacity: number;
  change: (opacity: number) => void;
}) {
  const value = Math.round(opacity * 100);
  return (
    <label className="col-span-2 mt-1 text-xs">
      {name}不透明度 {value}%
      <input
        className="w-full accent-primary"
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => change(e.target.valueAsNumber / 100)}
      />
    </label>
  );
}
