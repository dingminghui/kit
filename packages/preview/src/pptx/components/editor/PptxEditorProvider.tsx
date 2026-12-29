import type { Element } from "pptxtojson";
import type { ReactNode, RefObject } from "react";
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from "react";
import { usePptxCanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import type { ExportOptions } from "../../hooks/usePptxExport.js";
import { usePptxExport } from "../../hooks/usePptxExport.js";
import { usePptxPages } from "../../hooks/usePptxPages.js";
import type { usePptxViewport } from "../../hooks/usePptxViewport.js";
import type { ElementPropsPatch, PptxPreviewProps } from "../../types.js";

interface WorkspaceProps extends ExportOptions {
  view: ReturnType<typeof usePptxViewport>;
  container: RefObject<HTMLDivElement | null>;
  onRegenerateSlide?: PptxPreviewProps["onRegenerateSlide"];
}

function useWorkspace(props: WorkspaceProps) {
  const { editor, assets, view, container, onRegenerateSlide } = props;
  const { slide, scale, viewport, navigate } = view;
  const active = editor.presentation.slides[slide - 1];
  const { slideId } = active;
  const canvas = usePptxCanvasGestures(editor, active, scale, viewport);
  const exporting = usePptxExport(props, canvas.session.finishText);
  const pages = usePptxPages(editor, slide, navigate);
  const [panelOpen, setPanelOpen] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const pending = useRef<string | null>(null);

  useLayoutEffect(() => {
    const node = container.current;
    if (!node) return;
    let desktop: boolean | undefined;
    function resize(width: number) {
      const next = width >= 1024;
      if (next !== desktop) setPanelOpen(next);
      desktop = next;
    }
    resize(node.clientWidth);
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, [container]);

  const { selectRoot } = canvas;
  useLayoutEffect(() => {
    if (!pending.current) return;
    const last = active.elements.at(-1);
    if (last?.id === pending.current) {
      selectRoot([last.uid]);
      viewport.current?.focus({ preventScroll: true });
    }
    pending.current = null;
  }, [active, selectRoot, viewport]);

  function insert(item: Element) {
    canvas.session.finishText();
    pending.current = item.id;
    editor.commitCommand({ type: "INSERT_ELEMENTS", slideId, elements: [item] });
  }

  function update(uid: string, props: ElementPropsPatch) {
    editor.commitCommand({ type: "UPDATE_ELEMENT_PROPS", slideId, uid, props });
  }

  const regenerateSlide = useCallback(
    async (index: number) => {
      if (!onRegenerateSlide) return;
      const target = editor.presentation.slides[index];
      if (!target) return;
      canvas.session.finishText();
      setRegeneratingId(target.slideId);
      try {
        const nextSlide = await onRegenerateSlide({
          slideId: target.slideId,
          index,
          slide: target,
        });
        if (nextSlide) editor.replaceSlide(target.slideId, nextSlide);
      } finally {
        setRegeneratingId((current) => (current === target.slideId ? null : current));
      }
    },
    [canvas.session, editor, onRegenerateSlide],
  );

  return {
    editor,
    assets,
    active,
    canvas,
    pages,
    exporting,
    panelOpen,
    setPanelOpen,
    insert,
    update,
    container,
    canRegenerate: Boolean(onRegenerateSlide),
    regeneratingId,
    regenerateSlide,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
const Context = createContext<Workspace | null>(null);

export function PptxEditorProvider({
  children,
  ...props
}: WorkspaceProps & { children: ReactNode }) {
  const workspace = useWorkspace(props);
  return <Context.Provider value={workspace}>{children}</Context.Provider>;
}

export function usePptxWorkspace() {
  return useContext(Context);
}
