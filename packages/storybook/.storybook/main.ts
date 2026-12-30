import type { StorybookConfig } from "@storybook/react-vite";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import type { UserConfig } from "vite";
import { mergeConfig } from "vite";

const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  addons: ["@storybook/addon-docs"],
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  staticDirs: ["../public"],
  viteFinal(config) {
    return mergeConfig(config, {
      plugins: [tailwindcss()],
      build: {
        // 各格式按 Story 分包，预算包含 Storybook 运行时和独立的文档引擎。
        chunkSizeWarningLimit: 1200,
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (/\/node_modules\/(echarts|zrender)\//.test(id)) return "pptx-charts";
              if (/\/node_modules\/katex\//.test(id)) return "pptx-math";
            },
          },
          onwarn(warning, warn) {
            const id = warning.id ?? "";
            // 浏览器工作台不使用服务端组件，Rollup 会忽略这些依赖的客户端指令。
            if (
              warning.code === "MODULE_LEVEL_DIRECTIVE" &&
              warning.message.includes("use client") &&
              /node_modules\/(lucide-react|react-pdf|@tiptap\/react)\//.test(id)
            )
              return;
            // 上游工具包把纯函数注解放在了属性访问前，Rollup 会自行移除。
            if (
              warning.code === "INVALID_ANNOTATION" &&
              id.endsWith("/@daybrush/utils/dist/utils.esm.js") &&
              warning.message.includes("PURE")
            )
              return;
            warn(warning);
          },
        },
      },
      resolve: {
        alias: [
          {
            find: /^@kit\/(pdf|docx|excel|pptx)$/,
            replacement: fileURLToPath(new URL("../../$1/src/index.ts", import.meta.url)),
          },
        ],
        dedupe: ["react", "react-dom"],
      },
    } satisfies UserConfig);
  },
};
export default config;
