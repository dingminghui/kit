# AI 协作与工程规范（AGENTS.md）

本文件用于约束本仓库中**主智能体（Antigravity）**与**外部执行器（Codex CLI 等子智能体）**的工程规范、任务派发方式与验收边界。

---

## 一、主智能体与 Codex CLI 的职责边界（基于 CLI 能力边界）

### 1. Codex CLI 适合承担的工作（沙箱内代码执行）

Codex CLI 运行在本地受限沙箱（`workspace-exec` / `workspace-write`）中，擅长专注、自治的代码编写与重构：

- 按既定方案编写业务代码、组件拆分、类型定义、工具函数与单元测试。
- 在本地执行静态与构建校验：`pnpm typecheck`、`pnpm build`、`pnpm run lint:check`、`pnpm run format:check`。
- 基于 Mock 或 Node 环境验证纯逻辑、数据处理与边界条件。

**Codex CLI 的能力边界（不应强行交由其兜底）：**

- 沙箱通常无外网权限，无法稳定执行依赖安装（`pnpm add`）或查询最新线上包信息。
- 无法启动长期 Dev Server 并驱动真实浏览器完成视觉、样式、Canvas/Worker 渲染与交互体验验收。
- 无法直接调用主智能体的浏览器、Web 搜索或外部 MCP 服务。

### 2. 主智能体（Antigravity）必须亲自负责与验收的工作

**禁止在 Codex 返回后直接照单全收并原样转述给用户。** 主智能体必须履行以下职责：

1. **前置准备与方案制定**：
   - 联网核对依赖版本兼容性并提前安装依赖（如 `pnpm --filter <pkg> add ...`）。
   - 阅读仓库现状，制定清晰的阶段计划、目录结构与验收清单后再派发。
   - 派发 Prompt 中必须显式携带本文件的代码规范（中文注释、目录划分、UI 规范等）。
2. **代码审查与规范验收（Code Review）**：
   - 逐一检查 Codex 新增/修改的文件，重点验收：
     - 目录划分是否清晰、符合组件化规范，避免把所有文件平铺在模块根目录。
     - 代码注释是否统一使用**中文**且准确清晰。
     - UI 交互细节是否达标（如无障碍属性、Tailwind v4 + shadcn 语义变量、避免 `overflow-hidden` 裁切弹层）。
     - 导出边界与打包配置（如 `tsup.config.ts` 的 external 配置与子路径导出）是否合理。
   - 若发现不符合规范之处，由主智能体直接修整或打回给 Codex 补齐。
3. **运行态与浏览器验收**：
   - 涉及前端 UI、Worker/静态资源加载、样式布局、交互反馈的改动，不能只以 Codex 的“静态编译通过”作为最终验收标准。
   - 需要实机验证时，由主智能体通过浏览器工具或本地运行环境亲自验收；若当前任务未执行真实浏览器实测，必须向用户如实说明已验证与未验证的边界。
4. **最终门禁复核**：
   - 交付前由主智能体亲自复核 `git status` 以及 `typecheck`、`build`、`lint:check`、`format:check`，确保工作区干净、无临时文件残留、零警告零错误。

---

## 二、仓库代码与组件规范

### 1. 语言与注释

- **非必要不写注释**：命名本身已经清晰表达含义的变量、Props 字段、简单函数不需要写注释（拒绝“废话注释”）。
- 仅在解释**原因（Why）**、复杂算法、边界情况或底层库/浏览器兼容 hack 时写注释，且**统一使用中文**。
- 面向用户的提示文案与无障碍标签（`aria-label`）均使用自然简洁的中文。

### 2. 目录划分规范（拒绝平铺）

四个独立的无样式受控包为 `@kit/pdf`、`@kit/docx`、`@kit/excel`、`@kit/pptx`。每个包通过自己的 `src/index.ts` 导出公共 API。格式包负责渲染、交互能力与事件通知，宿主通过受控属性、回调、句柄或编辑器控制器管理状态。

```text
packages/
├── <format>/src/
│   ├── index.ts
│   ├── types.ts
│   ├── components/    # 格式渲染与交互
│   ├── hooks/
│   └── utils/
└── storybook/
    ├── .storybook/    # Storybook 11 与 Vite 配置
    ├── public/samples/<format>/
    └── src/
        ├── components/ui/    # 宿主通用控件
        ├── stories/<format>/ # 按职责拆分组件、Hook 和工具函数
        └── styles.css
```

### 3. UI 与交互规范（`@kit/storybook`）

- 工具栏、侧栏、搜索条、属性面板和状态提示均由 Storybook 宿主实现。示例只从各包公共入口导入。
- 使用 Node 22.12 及以上版本运行 `pnpm storybook` 和 `pnpm build-storybook`，在开发服务和静态产物中分别核对 `/samples/<format>/` 资源、PDF Worker 与实际交互。
- PPTX 续页使用流式追加，单页重生成使用 `replaceSlide`。验收时检查正在编辑的页面与撤销记录，内联格式工具所在容器需保留 `data-pptx-keep-text-edit`；同时核对表格单元格编辑/行列增删、图片裁切与替换、右键菜单、导出降级报告及全屏放映模式。
- 样式统一基于 **Tailwind CSS v4 + shadcn 语义变量**（`bg-background`、`bg-card`、`bg-popover`、`text-foreground`、`border-border` 等），避免硬编码颜色值。
- 图标统一使用 `lucide-react`。
- 工具栏按钮使用统一的 `ToolbarButton` 组件，保证一致的尺寸、状态样式与无障碍属性。

### 4. 可读性与组件拆分

- **禁止嵌套/多重三目运算符**：超过两分支或嵌套的条件判断，优先抽取具名辅助函数配合 `if` 提前返回，避免难以阅读的链式三目表达式。
- **组件保持细粒度与单一职责**：复杂区域（如工具栏、侧边栏、视口列表）应继续按子功能拆分到子目录（如 `components/toolbar/`、`components/sidebar/`），避免单个组件承担过多交互细节。

### 5. TypeScript 与模块约定

- 开启 `strict: true` 与 `verbatimModuleSyntax: true`，类型导入必须使用 `import type`。
- `src/` 内部相对路径导入统一保留 `.js` 后缀（符合 ESM + NodeNext/Bundler 输出习惯）。
- 第三方重型渲染引擎（如 `react-pdf`、`pdfjs-dist`）在 `tsup.config.ts` 中需保持 `external`，避免将引擎代码打入库产物。
