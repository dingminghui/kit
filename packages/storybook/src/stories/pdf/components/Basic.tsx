import type { PdfRotation, PdfViewerHandle } from "@kit/pdf";
import { PdfViewer } from "@kit/pdf";
import { useRef, useState } from "react";

export function Basic() {
  const viewer = useRef<PdfViewerHandle>(null);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState<PdfRotation>(0);
  const [query, setQuery] = useState("");
  const [events, setEvents] = useState<string[]>([]);
  function log(name: string, value: unknown) {
    setEvents((items) => [name + " " + JSON.stringify(value), ...items.slice(0, 49)]);
  }
  return (
    <main className="basic flex h-dvh flex-col gap-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={page <= 1} onClick={() => viewer.current?.prevPage()}>
          上一页
        </button>
        {page} / {count}
        <button disabled={page >= count} onClick={() => viewer.current?.nextPage()}>
          下一页
        </button>
        <button onClick={() => setScale(Math.max(0.25, scale - 0.25))}>缩小</button>
        {Math.round(scale * 100)}%
        <button onClick={() => setScale(Math.min(3, scale + 0.25))}>放大</button>
        <button onClick={() => setRotation(((rotation + 90) % 360) as PdfRotation)}>旋转</button>
        <input
          type="search"
          aria-label="搜索"
          placeholder="搜索 PDF"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button onClick={() => viewer.current?.searchPrev()}>上一处</button>
        <button onClick={() => viewer.current?.searchNext()}>下一处</button>
      </div>
      <div className="min-h-0 flex-1">
        <PdfViewer
          source="/samples/pdf/tracemonkey-paper.pdf"
          viewerRef={viewer}
          page={page}
          scale={scale}
          rotation={rotation}
          searchQuery={query}
          onStatusChange={(s) => log("onStatusChange", s)}
          onLoadSuccess={({ numPages }) => {
            setCount(numPages);
            log("onLoadSuccess", { numPages });
          }}
          onPageChange={(p) => {
            setPage(p);
            log("onPageChange", p);
          }}
          onSearchStateChange={(state) => log("onSearchStateChange", state)}
          onLoadError={(e) => log("onLoadError", e.message)}
        />
      </div>
      <section>
        <h2>实时事件日志</h2>
        <pre role="log" className="h-32 overflow-auto text-xs">
          {events.join("\n")}
        </pre>
      </section>
    </main>
  );
}
