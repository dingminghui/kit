# `@kit/preview` 各格式在线编辑技术方案与选型分析

本文基于 `@kit/preview` 现有的纯前端预览架构，系统梳理 **PDF、Word (`.docx`)、Excel (`.xlsx` / `.csv`)、PPTX (`.pptx`)、Image** 五类格式在演进到「在线编辑」时的推荐技术方案，并说明每项选型背后的技术原因与边界权衡。

---

## 一、总览对比

| 格式 | 当前预览底层 | 推荐纯前端编辑方案 | 高保真 / 协作进阶方案 | 核心技术难点 |
| :-- | :-- | :-- | :-- | :-- |
| **PDF** | `react-pdf` + `pdfjs-dist` | 批注/签章/填表/页面操作：`pdfjs-dist` 渲染 + Overlay 交互层 + `pdf-lib` 增量写回 | PSPDFKit (Nutrient) / Apryse WebViewer | PDF 是固定坐标绘制指令流，缺乏段落流结构，不支持原生文字重排 |
| **Word (`.docx`)** | `docx-preview` | 自由编辑：`TipTap` / `ProseMirror` / `canvas-editor` + `docx` 导出；局部无损：`docxtemplater` / OOXML 补丁 | ONLYOFFICE / Collabora Online / WPS WebOffice | 精确分页流式重排、复杂样式/页眉页脚/修订留痕的无损回写 |
| **Excel (`.xlsx` / `.csv`)** | `exceljs` + `ssf` + `@tanstack/react-virtual` | 轻量编辑：现有虚拟网格 + 单元格编辑器 + `exceljs` 原地回写（可选 `hyperformula` 重算公式） | Univer（开源新一代）/ Handsontable / ONLYOFFICE | 数百种 Excel 函数依赖图重算、条件格式、透视表与大数据量渲染 |
| **PPTX (`.pptx`)** | `pptxtojson` + 自研 React/SVG 渲染层 | 自由画布：现有渲染层 + 选中/拖拽/富文本编辑 + `pptxgenjs` 导出；局部无损：`JSZip` + OOXML 补丁 | ONLYOFFICE / Collabora Online / WPS WebOffice | 复杂矢量/图表/母版动画在「解析→重建」链路中的有损丢失 |
| **Image** | 占位（规划手势缩放与旋转） | 裁剪/旋转/标注：`cropperjs` / `Konva` / `Fabric.js` + 离屏 Canvas 2D 合成导出 | WebGL / WebGPU 着色器管线、`Filerobot Image Editor`、`@jsquash/*` (WASM) | 大图内存占用、原图分辨率保真、像素操作与矢量标注分层管理 |

---

## 二、分格式技术方案与选型原因

### 1. PDF（`.pdf`）

#### 推荐方案

- **场景 A（批注、高亮、手写/电子签章、表单填写、页面删改/旋转/合并/拆分）—— 推荐纯前端方案**：
  - 渲染层继续复用现有 `pdfjs-dist`（Canvas + 文本层）。
  - 在页面之上叠加独立的交互层（SVG / Canvas / DOM Overlay）承接高亮、批注框、签章拖拽、画笔等编辑动作，并维护结构化标注状态。
  - 保存导出时使用 **`pdf-lib`**（或 `mupdf` WASM）直接读取原始 PDF `ArrayBuffer`，将标注、签章图片、表单值或页面顺序**增量写回** PDF 字节流（涉及中文文本写入时配合 `@pdf-lib/fontkit` 嵌入中文字体子集）。
- **场景 B（直接修改 PDF 原文排版与正文文字）**：
  - 接入专业商业 PDF SDK（如 **Apryse WebViewer**、**Nutrient / PSPDFKit**），或在业务流程上改为「编辑源文档（Word/HTML）→ 重新导出 PDF」。

#### 为什么这样选？

- **PDF 的本质限制**：PDF 不是像 HTML/Word 那样的流式文档，而是由绝对坐标定位的绘图与字形指令组成的「电子打印纸」。强行在纯前端修改一段正文文字，无法自动触发后续段落折行与跨页重排，极易出现文字重叠或截断。
- **增量写回保真度最高**：用 `pdf-lib` 在原始字节流上追加对象（注释、签章、页面变换），可以 **100% 保留** 原 PDF 的矢量图形、字体嵌入、加密元数据与原有排版，且纯前端零服务端成本。

---

### 2. Word（`.docx`）

#### 推荐方案

- **场景 A（通用富文本编辑 + 导出 `.docx`）**：
  - 采用成熟富文本内核（**TipTap / ProseMirror**、**Lexical**）承接编辑，导入时用 `mammoth`（或自研 OOXML 解析器）转换为编辑器 Schema，导出时用 **`docx`**（npm）生成 `.docx` 文件。
  - 若强需求「所见即所得 A4 分页、页眉页脚、纸张边距」体验，可选用基于 Canvas 自研排版引擎的开源方案（如 **`canvas-editor`**）。
- **场景 B（合同/报表模板填充、局部文案无损替换）**：
  - 使用 **`docxtemplater`** 或 `JSZip` 直接对 `word/document.xml` 做定点占位符替换 / XML 原地补丁。
- **场景 C（复杂公文排版、修订留痕、多人协同）**：
  - 集成文档引擎：**ONLYOFFICE Document Server**、**Collabora Online**（基于 LibreOffice）或 **WPS WebOffice**。

#### 为什么这样选？

- **不能直接把现有 `docx-preview` 改成 `contentEditable`**：`docx-preview` 的定位是高还原只读渲染器，它输出的 DOM 与内联样式高度耦合，缺少结构化文档模型、撤销/重做栈、分页重排算法，更没有将 DOM 反向序列化回合法 OOXML 的能力。
- **分页流式排版成本极高**：Word 的表格跨页拆分、浮动环绕图文、页眉页脚分节、样式继承与修订记录是前端富文本领域最复杂的工程问题之一。轻量需求应接受「标准富文本 Schema 映射」，高保真公文编辑应直接复用专业 Office 引擎。

---

### 3. Excel（`.xlsx` / `.csv`）

#### 推荐方案

- **场景 A（轻量数据编辑、改值/样式/增删行列 + 无损导出）—— 与现有架构无缝衔接**：
  - 直接在现有 `@kit/preview/excel` 的虚拟滚动网格（`@tanstack/react-virtual`）上叠加单元格编辑态（双击进入输入框、公式栏联动修改、选区拖拽、复制粘贴、撤销栈）。
  - 内存中保留或同步更新 **`exceljs` 的 `Workbook` 实例**，导出时直接调用 `workbook.xlsx.writeBuffer()` 输出 `.xlsx`（`.csv` 则直接按 RFC 4180 序列化）。
  - 若需要修改单元格后实时重算公式结果，额外接入纯前端公式计算引擎 **`hyperformula`**（或 `fast-formula-parser`）。
- **场景 B（类 Excel 全功能电子表格：复杂公式联动、筛选排序、条件格式、图表、数据透视、协同）**：
  - 直接集成开源电子表格引擎 **Univer**（Canvas 渲染、原生内置公式引擎与插件化架构），或商业/自托管方案 **Handsontable**、**ONLYOFFICE**。

#### 为什么这样选？

- **Excel 是纯前端最容易实现高保真回写的 Office 格式**：与 Word/PPTX 不同，电子表格的数据结构天然规整（行、列、单元格值/公式/样式），且仓库已引入的 `exceljs` **同时支持读取与写回同一份 `Workbook` 对象**，能在较低开发成本下完成轻量编辑与导出。
- **公式引擎是复杂度拐点**：一旦业务需要支持数百个 Excel 函数、跨 Sheet 引用依赖图、循环引用检测、条件格式联动和内嵌图表实时更新，自研维护成本会指数级上升，此时直接切换到 **Univer** 是性价比最高的选择。

---

### 4. PPTX（`.pptx`）

#### 推荐方案

- **场景 A（纯前端自由画布编辑 + 重导出）—— 基于现有架构平滑演进**：
  - 将当前 `@kit/preview/pptx` 中 `pptxtojson` 解析出的 `PptxPresentation` 提升为可变状态模型（配套撤销/重做历史栈）。
  - 在现有 `PptxElementRenderer` 外层增加画布编辑交互层（单选/框选、拖拽定位、八向缩放手柄、旋转、层级调整、双击进入富文本编辑、增删页、插入图形/图片/表格）。
  - 导出时将编辑后的 JSON 模型映射为 **`pptxgenjs`** 调用，生成新的 `.pptx` 文件（开源标杆可参考 `pptxtojson` 同作者的 **PPTist**）。
- **场景 B（模板套打、局部文案/图片无损替换、调序/删页）**：
  - 使用 **`JSZip`** 解压原 `.pptx`，直接定位并修补目标 XML（`ppt/slides/slideN.xml`、`ppt/media/*`）后重新打包 ZIP，100% 保留原有母版、动画与图表。
- **场景 C（高保真复杂母版/动画/图表与多人协同）**：
  - 集成 **ONLYOFFICE Document Server**、**Collabora Online** 或 **WPS WebOffice**。

#### 为什么这样选？

- **充分利用已有沉淀**：当前 `@kit/preview/pptx` 已经具备结构化的 `pptxtojson` 解析结果和完整的 React/SVG 元素渲染层，往「自由画布编辑器」演进不需要重写渲染链路。
- **有损重建 vs 无损补丁的本质权衡**：「`pptxtojson` → 画布编辑 → `pptxgenjs` 导出」自由度最高，但原文件中未被模型覆盖的高级特性（如复杂 SmartArt、3D 效果、切换动画）在重导出后会丢失；若业务核心是「不破坏原稿样式的前提下改字换图」，OOXML 原地补丁才是正确路线。

---

### 5. Image（`.jpg` / `.png` / `.webp` / `.svg`）

#### 推荐方案

- **场景 A（轻量裁剪、旋转、翻转、调色、涂鸦/马赛克/文字/箭头标注）**：
  - **裁剪/旋转**：使用 **`cropperjs`** 或 **`react-easy-crop`** 配合离屏 **HTML5 Canvas 2D** 输出。
  - **标注/涂鸦/贴纸**：引入轻量 2D 画布交互库（**`Konva`** 或 **`Fabric.js`**），将原图作为底图层、标注作为独立矢量图层（支持二次选中修改、删除与撤销），保存时统一合成到原分辨率离屏 Canvas 并调用 `canvas.toBlob()` 导出。
  - **SVG 编辑**：保留 XML/DOM 结构做矢量属性修改（填充色、描边、viewBox），或按目标倍率栅格化导出为 PNG/WebP。
- **场景 B（专业滤镜、多图层混合、高分辨率无卡顿、跨格式高效编码）**：
  - 渲染管线升级为 **WebGL / WebGPU**（如 `PixiJS` + 自定义 Shader），或直接集成成熟图片编辑组件（如 **`Filerobot Image Editor`**）；需要高质量 WebP/AVIF/JPEG 压缩编码时，接入 **`@jsquash/*`**（WASM 编解码器）。

#### 为什么这样选？

- **浏览器原生能力最完备**：图片是五种格式中唯一不需要复杂第三方解析器即可在纯前端实现高质量编辑与无损/可控有损导出的格式。
- **必须坚持「底图与标注分层 + 原分辨率导出」**：编辑交互在屏幕适配尺寸上进行以保证流畅度，最终导出时将矢量标注坐标按缩放比例映射回**原始图片分辨率**的离屏 Canvas 合成，才能避免导出的图片变模糊。

---

## 三、跨格式架构决策建议

在为产品规划编辑能力时，建议优先按以下原则分层决策，避免陷入过度自研：

1. **只做批注 / 签章 / 局部改值 / 模板填充**：优先选 **纯前端增量写回或定点补丁**（PDF 用 `pdf-lib`、Excel 用 `exceljs`、Word/PPTX 用 OOXML 补丁、Image 用 Canvas 2D），开发成本低、原文件保真度高。
2. **需要自由编辑但可接受有限格式子集**：选 **纯前端结构化编辑器 + 导出**（Word 用 TipTap/ProseMirror、Excel 用 Univer、PPTX 用现有画布 + `pptxgenjs`、Image 用 Konva/Fabric.js）。
3. **需要接近桌面端 Office 的全功能高保真与多人实时协作**：直接接入 **ONLYOFFICE / Collabora Online / WPS WebOffice** 等专业文档引擎，而非从零自研 Word/PPTX 排版内核。
