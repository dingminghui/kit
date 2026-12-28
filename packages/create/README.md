# @kit/create

Vite + React 项目脚手架核心包，供 `@kit/cli`（`kit create`）调用，快速生成基于 Vite 7 + React 19 + TypeScript 5 的前端项目。

## 使用方式

### 在本仓库根目录

```bash
pnpm kit list
pnpm kit create my-app
pnpm kit create my-app -f api,msw --yes
```

### 全局本地发布后（`pnpm release:local`）

```bash
kit create my-app
kit create my-app -f api,msw,playwright --yes
kit create my-app --no-install --no-git -y
kit create --help
```

## 内置特性

- **核心框架**：Vite 7 + React 19 + TypeScript 5（严格模式、`verbatimModuleSyntax`、`@/*` 别名）
- **样式与组件**：Tailwind CSS v4 + shadcn/ui（`radix-nova`）+ Radix UI + Lucide Icons + `src/libs/utils.ts`（`cn`）
- **状态与路由**：Zustand + TanStack Query + React Router v7
- **页面目录结构**：`src/pages/<PageName>/{components,hooks,index.ts}`
- **三套环境**：`.env.develop`（`pnpm dev` / `pnpm build:develop`）、`.env.uat`（`pnpm build:uat`）、`.env.production`（`pnpm build`）
- **代码质量**：ESLint 9 Flat Config + Prettier 3（`organize-imports` + `tailwindcss`）+ Stylelint 16 + `.editorconfig` + Vitest / Testing Library
- **AI 协作规则**：自动生成 `AGENTS.md`（默认在 `.gitignore` 中忽略）

## 可选功能（`-f / --features`）

- `api`：Axios 请求封装、Token 鉴权与布局示例
- `msw`：Mock Service Worker 本地与测试 Mock（`pnpm dev:mock`）
- `playwright`：Playwright E2E 测试配置与示例（`pnpm prepare:e2e`、`pnpm test:e2e:ci`）

## 更新模板版本

编辑 `packages/create/package.json` 中的 `templateVersions` 字段即可统一更新生成项目的依赖版本。
