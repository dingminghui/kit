type Entry<T> = { title: string; pageNumber?: number; items: T[] };
export function Outline<T extends Entry<T>>({ items, go }: { items: T[]; go: (item: T) => void }) {
  if (!items.length) return <p className="text-secondary">文档暂无大纲</p>;
  return (
    <ol>
      {items.map((item, i) => (
        <li key={i}>
          <button
            type="button"
            disabled={!item.pageNumber}
            className="flex w-full cursor-pointer items-baseline justify-between gap-2 rounded-md p-2 text-left break-words hover:bg-muted"
            onClick={() => go(item)}
          >
            <span className="min-w-0">{item.title}</span>
            <span className="text-xs text-secondary">{item.pageNumber}</span>
          </button>
          {item.items.length > 0 && (
            <div className="pl-2">
              <Outline items={item.items} go={go} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
