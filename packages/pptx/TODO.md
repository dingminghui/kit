# `@kit/pptx` 待办计划与当前能力边界（TODO）

本文档记录 `@kit/pptx` 及 `@kit/storybook` 宿主工作台的**下一步演进计划**，以及**当前明确不支持或存在降级的特性清单**，便于后续迭代按优先级推进并保持对外能力边界透明。

---

## 一、已完成里程碑（近期）

- [x] 字体替身映射（`DEFAULT_PPTX_FONT_MAP`）、缺失字体检测、`<style>` 引用计数去重、导出 `<a:ea>` 补全与只读/编辑行距对齐。
- [x] 原生 OMML 数学公式解析、按需 KaTeX 分包渲染与 OOXML 坐标同步无损导出。
- [x] 音视频媒体原封面图提取、等比无失真占位兜底与无损嵌入导出。
- [x] 形状与背景图案填充（`a:pattFill`）无损导出、折角形状 `foldedCorner` 标准名修正。
- [x] 图表高保真导出补强：
  - 散点图/气泡图多系列独立 X 轴写回与内嵌工作表同步（消除 `chart-scatter-x-unified`）。
  - 气泡图 `bubbleScale` / `sizeRepresents` / `showNegBubbles` 无损读写（消除 `chart-bubble-style`）。
  - 组合图多轴（主/次 Y 轴）独立 `<c:valAx>` 写回（消除 `chart-combo-axes`）。
- [x] 编辑器样式能力与属性面板补齐：
  - `roundRect` 圆角半径读写辅助（`getRoundRectRadiusRatio` / `buildRoundRectPath`）与渲染/导出统一。
  - Storybook `Inspector` 补齐无填充/纯色（含透明度）/渐变/8 种预设图案、阴影、圆角比例、文字方向/自动换行/内边距及 20 种图片遮罩。
- [x] 图表全链路细节优化与编辑升级：
  - 扩展 `ChartElement` / `ChartPatch`、OOXML 解析与导出写回：图表标题、主/次坐标轴标题/上下界/网格线/数字格式、折线平滑、柱宽与重叠比例、多维数据标签（数值/百分比/类目名/系列名/位置/颜色）与散点样式。
  - 修复 ECharts 渲染细节与性能：补齐气泡图 `sizeRepresents`（面积/宽度）与 `showNegBubbles` 渲染口径、双轴组合图关闭次轴网格线消除重影、透传幻灯片 `fontMap` 字体、拆分 `setOption` 与 `resize` 消除拖拽缩放掉帧，并移除遗留 SVG 死代码 `utils/chart.ts`。
  - 开放 `bubbleChart` 新建与三维数据/样式编辑、`comboChart` 基础样式与主次轴切换、`transposeChartData` 纯函数工具，并在 Storybook 轻量受控对接。
- [x] 导入 → 编辑 → 导出 → 再渲染的 Playwright Round-trip 自动化视觉校验闭环（覆盖样式面板编辑与气泡图插入/编辑往返）。

---

## 二、待办的下一步计划

### P0｜高保真导出架构升级

- [ ] **未修改页直通 / 增量写回**：基于原始 `.pptx` ZIP 包追踪脏页（`dirtySlideIds`），导出时未改页直接复用原 `slideN.xml` 与关系，避免全量重建导致整份文稿的动画、母版、SmartArt 与扩展图表丢失。
- [ ] **组合图跨类型支持增强**：支持组合图中包含散点图/更多图表组混合，而不仅限于柱形/折线/面积图组（消除 `chart-combo-partial` / `chart-combo-primary`）。
- [ ] **LibreOffice Round-trip 差异自动化对比**：结合 `tests/visual/render-reference.mjs`，将导出后的 `.pptx` 自动交由 LibreOffice 转图并与浏览器渲染结果做像素级回归比对。

### P1｜编辑体验与创作能力补全

- [ ] **多选批量样式与分布**：多选状态下在属性面板支持批量修改填充色、边框、字号、字体与不透明度，并在工具栏补齐等距分布（`distribute-h` / `distribute-v`）。
- [ ] **编辑器内查找与替换**：将 `usePptxSearch` 能力延伸到编辑态，支持跨页查找、高亮定位与单条/全部替换（纳入撤销栈）。
- [ ] **插入能力扩展**：在工具栏支持线条/箭头连接符及音视频媒体插入（图表已支持 7 种常见类型含气泡图）；评估公式元素支持 LaTeX 文本编辑并重新生成 OMML/回退图。
- [ ] **主题色一键换肤**：基于 `themeColors` 提供配色方案切换，联动更新背景、形状与图表色板。
- [ ] **文本框溢出检测与自动适配**：针对 AI 生成长文本场景，提供超框告警与一键缩字/自动调高。

### P2｜预览、放映与大文稿性能

- [ ] **原生动画与切页动效**：解析 `p:transition` 与基础 `p:timing`（按点击逐步显现），接入 `PptxPresenter` 已预留的 `visibleElementIds` / `enteringElementIds` 驱动放映动画。
- [ ] **预览视口手势与内部跳转**：为 `PptxViewer` 补齐滚轮/双指缩放与拖拽平移；支持幻灯片内部锚点超链接跳转（当前仅支持外部链接）。
- [ ] **放映器演讲工具**：支持 `B`/`W` 黑屏/白屏快捷键、激光笔/画笔临时批注、演讲计时器与快速跳页缩略图浮层。
- [ ] **大文稿性能优化**：
  - 优化 `PptxEditorCanvas` 中的 `collectPresentationFonts`，改为按页缓存/增量计算，避免任意元素编辑触发全量遍历。
  - 为编辑器左侧缩略图栏（`Slides`）接入虚拟滚动或按需懒渲染，降低 50+ 页文稿同时挂载多个 ECharts/KaTeX 实例的内存与帧率开销。
- [ ] **AI 元素级局部改写**：在现有整页流式追加与 `replaceSlide` 基础上，支持选中单个或多个元素发起局部 AI 改写并完整接入历史撤销栈。

---

## 三、当前不支持或存在降级的点

以下清单基于 `packages/pptx/src/utils/inspect.ts`、`packages/pptx/src/utils/export/` 与渲染器现状整理：

### 1. 源文件特性（全量重建导出时会丢失或扁平化）

| 特性 | 当前行为 | 告警码 | 说明 |
| --- | --- | --- | --- |
| 切页动画（`p:transition`） | 预览不播放；导出丢弃 | `transition-dropped` | 待 P0 增量写回与 P2 放映器动画支持 |
| 元素动画（`p:timing`） | 预览不播放；导出丢弃 | `animation-dropped` | 同上 |
| 配音自动播放 / 自动换片计时 | 预览不自动触发；导出丢弃 | `narration-dropped` | 音视频本身可手动点击播放与无损导出 |
| 扩展图表（ChartEx：瀑布/漏斗/树状/箱线/旭日图等） | 无法解析渲染；导出丢弃 | `chartex-dropped` | `pptxtojson` 与 `pptxgenjs` 均未覆盖 ChartEx |
| SmartArt 图示（`diagram`） | 渲染拆解后的子图形或纯文本；导出扁平化为独立图形 | `smartart-flattened` / `diagram-empty-skipped` | 不可在导出后继续作为 SmartArt 编辑 |
| 母版与版式图形（`slideMaster` / `slideLayout`） | 渲染为底层不可编辑图层；导出扁平化写入页面底层 | `layout-flattened` | 不保留母版继承关系，也不支持在线编辑母版 |

### 2. 图表与元素级限制

| 特性 | 当前行为 | 告警码 | 说明 |
| --- | --- | --- | --- |
| 非标准/3D/雷达/股价等未映射图表类型 | 部分无法导出，导出时跳过 | `chart-unsupported` | 当前完整支持柱形、折线、面积、饼图、环形、散点、气泡及柱/折/面组合图 |
| 含非柱/折/面图组的组合图 | 仅保留首个可用图组或仅保留柱/折/面图组 | `chart-combo-primary` / `chart-combo-partial` | 受限于 `pptxgenjs` 组合图支持范围 |
| 原生 OMML 数学公式内容编辑 | 支持 KaTeX 渲染与移动/缩放/无损导出；公式内容本身只读 | 无原始 XML 时 `math-rasterized` / `math-skipped` | 尚不支持在线编辑公式内容 |
| 形状图片填充的编辑器上传 | 支持导入渲染与导出；属性面板暂未提供给形状更换图片填充 | `shape-image-fill-skipped`（读取失败时） | 仅支持保留已有图片填充或切回其他填充模式 |
| 复杂自由形状/未支持预设形状 | 未匹配预设且无有效 SVG path 时导出回退为矩形 | `shape-fallback` | 已有 `path` 时优先走 `custGeom` 导出 |
| 图片滤镜（亮度/对比度/饱和度/锐化/色温）导出 | 预览端支持 CSS/SVG 滤镜渲染；编辑面板未开放调节，导出不写回滤镜 | — | — |
| 幻灯片内部跳转链接（跳转到指定页） | 仅支持外部 `http(s)://` / `mailto:` 链接 | — | 内部 action link 尚未接入导航 |
| 协作与批注（Comments / 实时多人协同） | 不支持 | — | 当前为单机受控内核 |
