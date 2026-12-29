# PPTX 流式生成与在线编辑前后端契约（v1）

本文档定义后端 PPTX 生成服务（`nullht_enterprise_base_pptx_generator_plus`）与前端编辑器（`@kit/preview/pptx`）之间的**流式 JSON 协议与接口契约**。

核心设计目标：

- **单一数据源**：以 `StreamPresentation` / `StreamSlide` JSON 作为生成、预览、编辑、自动保存的统一数据模型，`.pptx` 仅作为最终导出物。
- **首屏秒级可编辑**：第 1 页生成完成后立即通过 SSE 推送 `slide_ready`，前端立刻进入可编辑画布；后续页面在后台静默追加，不打断当前编辑与撤销栈。
- **零误拖体验**：后端将静态背景/装饰图形合并为单张透明 PNG 并标记 `locked: true`，前端画布默认跳过锁定元素命中，用户可在图层树按需解锁。

---

## 一、画布坐标系约定

| 端 | 画布基准 | 换算公式 |
| :-- | :-- | :-- |
| **后端 SVG** | `1920 × 1080 px` | 基准源坐标系 |
| **契约 JSON / 前端画布** | **`720 × 405`**（对应 `10 × 5.625 in @ 72dpi`） | `scale = 720 / 1920 = 0.375` |
| **前端导出 PPTX（`pptxgenjs`）** | `10 × 5.625 in`（`pxToIn = value / 72`） | 1:1 无损还原后端 `PPTComposerV4` 尺寸 |

- 坐标与尺寸换算：`x_out = svg_x * 0.375`、`y_out = svg_y * 0.375`、`w_out = svg_w * 0.375`、`h_out = svg_h * 0.375`
- 字号换算：`font_pt = svg_font_size * 0.375`（与后端 `CoordinateMapper.FONT_SIZE_SCALE` 完全一致）

---

## 二、核心数据结构（JSON Schema）

前端提供 `normalizeStreamSlide` / `normalizeStreamPresentation` 工具函数（`@kit/preview/pptx` 导出），自动补齐默认值，后端仅需输出以下精简结构。

### 2.1 `StreamPresentation`

```ts
export interface StreamPresentation {
  /** 任务 / 演示文稿唯一 ID */
  taskId: string;
  /** 演示文稿标题 */
  title?: string;
  /** 画布逻辑尺寸，默认 { width: 720, height: 405 } */
  size?: {
    width: number;
    height: number;
  };
  /** 主题色板（来自 StyleConfig.colors），供前端色板推荐 */
  themeColors?: string[];
  /** 已生成的页面列表（初始可为空数组，后续通过 SSE slide_ready 追加） */
  slides: StreamSlide[];
}
```

### 2.2 `StreamSlide`

```ts
export interface StreamSlide {
  /** 页面稳定唯一 ID（如 "slide-0"），用于增量去重、自动保存与单页 AI 重生成 */
  slideId: string;
  /** 页面序号（0-based），用于排序或单页重生成定位 */
  index?: number;
  /** 页面类型：cover | outline | content | end */
  pageType?: string;
  /** 页面标题（用于大纲/日志展示） */
  title?: string;
  /** 页面背景填充，默认纯白 { type: "color", value: "#ffffff" } */
  fill?:
    | {
        type: "color";
        value: string;
      }
    | {
        type: "image";
        value: {
          url: string;
          opacity?: number;
        };
      };
  /** 演讲者备注（后端直接写入完整参考文献纯文本） */
  note?: string;
  /** 页面元素列表，按 order 从小到大（底层到顶层）排列 */
  elements: StreamElement[];
}
```

### 2.3 `StreamElement`（两类核心元素即可覆盖 V4 全部产出）

#### 1) 图片元素（背景底图 PNG / 独立图表 PNG / 病例外部图片）

```ts
export interface StreamImageElement {
  type: "image";
  /** 元素唯一 ID（如 "bg-0" / "chart-1" / "ext-img-0"） */
  id: string;
  /** 图层显示名称（如 "背景底图"、"流程图表"、"病例影像"） */
  name?: string;
  /** 语义角色，便于前后端区分处理 */
  role?: "background" | "graphic" | "content_image";
  /** 是否锁定图层；背景底图强烈建议为 true，防止编辑文字时误拖 */
  locked?: boolean;
  /** 图层顺序（z-index，越小越靠底层） */
  order: number;
  left: number;
  top: number;
  width: number;
  height: number;
  rotate?: number;
  opacity?: number;
  /** 图片地址：支持 OSS HTTPS URL 或 data:image/... base64 */
  url: string;
  /** 可选：裁剪形状（rect | roundRect | ellipse），默认 rect */
  geom?: string;
}
```

#### 2) 文本元素（对应 `SVGElementParser` 提取的 `TextElement`）

```ts
export interface StreamTextRun {
  text: string;
  color?: string;
  fontSize?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

export interface StreamTextElement {
  type: "text";
  id: string;
  name?: string;
  locked?: boolean;
  order: number;
  left: number;
  top: number;
  width: number;
  height: number;
  rotate?: number;
  /** 对齐方式：left | center | right */
  align?: "left" | "center" | "right";
  /** 垂直对齐：top | mid | down，默认 top */
  vAlign?: "top" | "mid" | "down";
  /** 是否自动换行（单行居中/右对齐标题可设为 false） */
  wrap?: boolean;
  /** 方式 A（推荐）：结构化富文本片段，由前端统一转为安全 HTML */
  runs?: StreamTextRun[];
  /** 方式 B：直接传 HTML（与 pptxtojson 格式一致，优先使用 runs） */
  content?: string;
}
```

> **后端极简原则**：后端无需拼接复杂 HTML，只需把 `TextElement.styled_runs` 直接映射为 `runs` 数组即可；前端 `normalizeStreamSlide` 会自动将其转为标准编辑器富文本 HTML。

### 2.4 单页 JSON 示例

```json
{
  "slideId": "slide-2",
  "index": 2,
  "pageType": "content",
  "title": "临床病程演进",
  "fill": { "type": "color", "value": "#FFFFFF" },
  "note": "参考文献:\n\n[1] NEJM 2024; 390: 123-135.",
  "elements": [
    {
      "type": "image",
      "id": "bg-2",
      "name": "背景底图",
      "role": "background",
      "locked": true,
      "order": 0,
      "left": 0,
      "top": 0,
      "width": 720,
      "height": 405,
      "url": "https://bucket.oss-cn-shanghai.aliyuncs.com/ppt/task123/slide_002_bg.png"
    },
    {
      "type": "text",
      "id": "text-title-2",
      "name": "页面标题",
      "order": 1,
      "left": 45,
      "top": 24,
      "width": 630,
      "height": 36,
      "align": "left",
      "wrap": true,
      "runs": [
        {
          "text": "临床病程演进与关键节点",
          "color": "#0066CC",
          "fontSize": 24,
          "fontFamily": "Microsoft YaHei",
          "bold": true
        }
      ]
    },
    {
      "type": "image",
      "id": "ext-img-0",
      "name": "胸部 CT 影像",
      "role": "content_image",
      "locked": false,
      "order": 2,
      "left": 410,
      "top": 90,
      "width": 265,
      "height": 220,
      "url": "https://bucket.oss-cn-shanghai.aliyuncs.com/ppt/task123/img_001.jpg"
    }
  ]
}
```

---

## 三、后端 API 接口契约

基础前缀：`/api/ppt-generator/pipeline`

### 3.1 启动流式生成（SSE）

```http
POST /api/ppt-generator/pipeline/stream
Content-Type: application/json
Accept: text/event-stream
```

**请求体**：沿用现有 `PptRequest`（`user_name`、`outline`、`request_texts`、`session_id`）。

**SSE 事件流**：

| 事件 `type` | 触发时机 | 负载示例 |
| :-- | :-- | :-- |
| `init` | 大纲解析完成后立即触发 | `{"type":"init","taskId":"abc123","title":"病例汇报","totalSlides":10,"size":{"width":720,"height":405},"themeColors":["#0066CC","#FF6B35"]}` |
| `status` | 阶段状态提示（图片预处理/样式分析等） | `{"type":"status","taskId":"abc123","stage":"style","message":"正在生成视觉样式..."}` |
| `slide_ready` | **每完成 1 页立即推送** | `{"type":"slide_ready","taskId":"abc123","index":0,"slide":{ /* StreamSlide */ }}` |
| `slide_error` | 单页生成失败（不中断其余页） | `{"type":"slide_error","taskId":"abc123","index":3,"message":"SVG 生成超时"}` |
| `complete` | 全部页面处理完毕 | `{"type":"complete","taskId":"abc123","totalSlides":10,"succeeded":9,"failedIndexes":[3]}` |
| `error` | 不可恢复错误 | `{"type":"error","taskId":"abc123","message":"大纲解析失败"}` |

> **关键要求**：主流程不再同步等待 `IMMService.convert_pptx_to_images` 与整份 `.pptx` 打包；每页完成 `slide_ready` 时同步持久化该页 JSON 到数据库/OSS，保证刷新页面可断点恢复。

---

### 3.2 获取完整演示文稿 JSON（二次打开 / 刷新恢复）

```http
GET /api/ppt-generator/pipeline/{task_id}/presentation
```

**响应（200）**：

```json
{
  "taskId": "abc123",
  "status": "completed",
  "version": 12,
  "presentation": {
    "taskId": "abc123",
    "title": "病例汇报",
    "size": { "width": 720, "height": 405 },
    "themeColors": ["#0066CC", "#FF6B35"],
    "slides": [/* StreamSlide[] */]
  }
}
```

- `status`: `"processing" | "completed" | "failed"`（若仍在生成中，返回目前已完成的 `slides`，前端可继续订阅增量事件或轮询）。

---

### 3.3 自动保存编辑结果（防抖调用，毫秒级）

```http
PUT /api/ppt-generator/pipeline/{task_id}/presentation
Content-Type: application/json
```

**请求体**：前端 `serializePresentationForSave(presentation)` 输出的完整 JSON（或按页 `PUT /api/ppt-generator/pipeline/{task_id}/slides/{slide_id}`）。

```json
{
  "version": 13,
  "presentation": {/* EditablePresentation 序列化结果 */}
}
```

**响应（200）**：

```json
{
  "taskId": "abc123",
  "version": 13,
  "savedAt": "2026-12-29T06:30:00Z"
}
```

---

### 3.4 单页 AI 重生成（热替换，不破坏其他页）

```http
POST /api/ppt-generator/pipeline/{task_id}/slides/{slide_index}/regenerate
Content-Type: application/json
```

**请求体**：

```json
{
  "slideId": "slide-2",
  "instruction": "改为左右双栏对比布局，突出关键指标数据"
}
```

**响应（200）**：

```json
{
  "taskId": "abc123",
  "index": 2,
  "slide": {/* 新的 StreamSlide，保持相同 slideId */}
}
```

前端收到后调用 `editorRef.current.replaceSlide(slideId, normalizeStreamSlide(res.slide))`，自动接入 Undo/Redo 栈。

---

### 3.5 可选：上传最终导出的 `.pptx`（云端分发/归档）

```http
PUT /api/ppt-generator/pipeline/{task_id}/pptx
Content-Type: multipart/form-data
```

- 字段：`file`（前端 `exportPptx` 生成的 `.pptx` Blob）。
- 后端上传至 OSS（建议版本化路径 `ppt/{task_id}_v{n}.pptx`），更新 `ppt_generation.pptx_file_key`，按需异步触发 IMM 刷新缩略图，返回新的签名 `pptx_url`。

---

## 四、后端改造与部署必查清单

1. **合并静态背景图形**：在 `session_converter_v4_persistent.py` 中，将背景/装饰/边框类 SVG 元素合并渲染为 1 张透明 PNG，设置 `role: "background"` 与 `locked: true`，每页 Playwright 截图可从几十次降至 1 次。
2. **OSS CORS 规则**：前端画布渲染及 `exportPptx` 导出时需通过 `fetch(url)` 读取图片字节，OSS Bucket 必须配置：
   - Allowed Origins：前端站点域名
   - Allowed Methods：`GET`, `HEAD`
   - Allowed Headers：`*`
   - Expose Headers：`ETag`, `Content-Type`
3. **OSS 签名有效期**：`StreamImageElement.url` 若使用签名 URL，建议有效期 ≥ 24 小时，或在 `GET /presentation` 时动态刷新签名，避免二次打开时图片过期。
