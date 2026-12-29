# @kit/pptx

宿主负责工具栏、缩略图、属性面板、上下文菜单、占位态和样式。三个视图都接受 `className` 和 `style`。视口的可用宽高由宿主设置。预览页码从 **1** 开始，编辑器和流式事件的索引从 **0** 开始。

## 预览文稿

```tsx
import { useRef, useState } from "react";
import { PptxViewer } from "@kit/pptx";
import type { PptxViewerHandle, PreviewSource } from "@kit/pptx";

function Preview({ source, query }: { source: PreviewSource; query: string }) {
  const viewerRef = useRef<PptxViewerHandle>(null);
  const [slide, setSlide] = useState(1);
  return (
    <PptxViewer
      source={source}
      viewerRef={viewerRef}
      slide={slide}
      onSlideChange={setSlide}
      searchQuery={query}
      viewMode="single"
      fitMode="fit-page"
      style={{ height: 480 }}
    />
  );
}
```

- `source` 接受 URL、File、Blob、ArrayBuffer、Uint8Array。已有 JSON 时传 `presentation`，它优先于 `source`。
- `usePptxDocument({ source, httpHeaders, withCredentials })` 返回加载状态、0 到 1 的进度、错误、原始缓冲区、解析结果、资源注册表和 `reload`。解析成功后可用返回的 `presentation` 和 `assets` 初始化编辑器。切换来源或卸载时 Hook 会释放解析资源。
- `viewerRef.current` 提供 `goToSlide`、`nextSlide`、`prevSlide`、`searchNext`、`searchPrev`、`clearSearch`、`download` 和 `reload`。使用受控页码时，请在 `onSlideChange` 中更新页码。搜索结果通过 `onSearchStateChange` 返回，宿主可用 `mark[data-pptx-search][data-active]` 单独标识当前命中。
- `PptxSlide` 接收 `slide` 对象、`size`、`themeColors`、缩放倍数和可选 `fontMap`。缩略图可设 `interactive={false}`。预览与编辑视口均支持 `auto`、`fit-width`、`fit-page`、`custom`、`fontMap` 和 `onMissingFonts`。`PptxViewer` 在 `continuous` 模式下默认按可视区 `overscan={2}` 虚拟化挂载。
- `PptxPresenter` 提供无样式受控全屏放映视图，支持方向键/空格/PageUp/PageDown/Home/End/Esc 翻页退出、`renderNotes` 演讲者备注插槽与 `fontMap`。

## 流式生成和编辑

```tsx
import { useEffect } from "react";
import { PptxEditorCanvas, usePptxEditor, usePptxStream } from "@kit/pptx";
import type { StreamSseEvent } from "@kit/pptx";

type Subscribe = (receive: (event: StreamSseEvent) => void) => () => void;

function Workspace({ subscribe }: { subscribe: Subscribe }) {
  const editor = usePptxEditor();
  const { pushEvent } = usePptxStream({ editor });
  useEffect(() => subscribe(pushEvent), [subscribe, pushEvent]);
  return (
    <>
      <button data-pptx-keep-text-edit="" onClick={editor.toggleBold}>
        加粗
      </button>
      <PptxEditorCanvas editor={editor} fitMode="fit-page" style={{ height: 480 }} />
    </>
  );
}
```

宿主负责订阅和解码 SSE。将六种事件逐条传给 `pushEvent`，可从 Hook 的 `state` 或同名顶层字段读取进度。绑定编辑器后，`init` 加载空文稿并重置历史，`slide_ready` 静默追加。相同任务中重放相同 slideId 会被忽略。回调 `onSlideReady(slide, index, event)` 接收归一化后的页面和原始索引。单页失败保留其余成果。成功重试清除对应错误。`reset()` 仅重置流状态。

`initialPresentation` 和 `presentation` 仅用于初始化。更换文稿请调用 `loadPresentation` 或重新挂载。传入外部 `assets` 时由宿主管理其生命周期。受控编辑页使用 `slideIndex` 和 `onSlideChange(index, slideId)`。若受控页正在编辑文字或变换元素，要求前插的流式页面会插在当前页之后，以保持当前页稳定。

宿主格式条和弹层根节点可标注 `data-pptx-keep-text-edit=""`，或配置 `keepTextEditSelector`。文字命令作用于当前 TipTap 选区，离开时一次性提交。页面逻辑坐标与字号均按一个文档点对应一个未缩放的 CSS 像素处理。组合内 `selectedElements` 和几何命令使用画布坐标。

| 用途 | 编辑器命令 |
| --- | --- |
| 页面 | `setActiveSlide`、`addSlide`、`duplicateSlide`、`deleteSlide`、`reorderSlide`、`replaceSlide`、`appendStreamSlide`、`loadPresentation`、`updateSlideFill`、`updateSlideNote` |
| 元素 | `insertText`、`insertShape`、`insertImage`、`insertTable`、`insertElements`、`replaceImage`、`setImageCrop`、`startImageCrop`、`previewImageCrop`、`finishImageCrop`、`updateElementProps`、`updateElementsGeometry`、`previewGeometry`、`commitTransform`、`cancelPreview`、`deleteElements`、`setElementLocked`、`renameElement` |
| 表格 | `startTableCellEdit`、`moveTableCellEdit`、`updateTableCell`、`insertTableRow`、`deleteTableRow`、`insertTableCol`、`deleteTableCol`、`resizeTableTrack`、`previewTableTrack`、`mergeTableCells`、`splitTableCell` |
| 图层 | `alignElements`、`reorderZIndex`、`reorderElement`、`groupSelected`、`ungroup`、`enterGroup`、`exitGroup` |
| 选区与剪贴板 | `selectElements`、`clearSelection`、`copy`、`cut`、`paste`、`duplicateSelected`（支持系统剪贴板文本/图片粘贴与文件拖入） |
| 文字 | `startTextEdit`、`finishTextEdit`、`toggleBold`、`toggleItalic`、`toggleUnderline`、`toggleStrike`、`toggleSubscript`、`toggleSuperscript`、`toggleBulletList`、`toggleOrderedList`、`indentList`、`outdentList`、`setTextColor`、`setTextHighlight`、`setFontSize`、`setFontFamily`、`setTextAlign`、`setLineHeight`、`setLetterSpacing`、`setLink` |
| 历史与保存 | `undo`、`redo`、`dispatch`、`markSaved`、`serialize`、`exportPptx`、`downloadPptx` |

`serialize()` 和编辑器导出命令先提交内联文字，再读取已提交的文稿。导出返回 `blob`、`buffer` 和 `warnings`。持久化成功后由宿主调用 `markSaved(version)`，传入对应快照的版本，避免误标后续编辑。独立函数 `downloadPptx(buffer, source?, fileName?)` 用于浏览器下载已有文件。

## 文件与导出

| 路径 | 内容 |
| --- | --- |
| `src/index.ts`、`src/types.ts`、`src/editor/types.ts` | 包入口、视图和编辑器类型 |
| `src/editor/` | runtime、pages、elements、text、output |
| `src/hooks/` | usePptxDocument、usePptxStream、usePptxEditor、usePptxViewport、usePptxScale、usePptxSearch、usePptxCanvasGestures、useLatest |
| `src/components/` | PptxViewer、slide 下的单页和元素渲染器、editor 下的画布和内联编辑器、overlay 下的 Moveable 与 Selecto 控件 |
| `src/utils/` | actions、align、canvasKeys、chart、commands、exportPptx、fill、geometry、gestures、group、history、htmlToRuns、insert、normalize、parse、richText、sanitize、search、source、stream |
| `src/utils/export/` | data、html、media、styles |
| `tests/pptx/` | 迁移 editing、editor、export、group、layout、stream，新增 controller、events、public、views |
| `tests/fixtures/` | charts-showcase.pptx、shapes-and-fills.pptx |

入口的运行时导出除三个视图和三个公开 Hook 外，还包括 `AssetRegistry`、`parsePptx`、`releasePptxResources`、`normalizePresentation`、`normalizeStreamPresentation`、`normalizeStreamSlide`、`createStreamState`、`reduceStreamEvent`、`serializePresentationForSave`、`exportPptx`、`downloadPptx`、`DEFAULT_STREAM_SLIDE_SIZE` 和 `PPTX_KEEP_TEXT_EDIT_ATTR`。流式协议、视图、编辑器与导出类型均可从包入口导入。
