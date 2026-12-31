import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const AVAILABLE_MODULES = ["pdf", "docx", "excel", "pptx"] as const;

export type KitModuleName = (typeof AVAILABLE_MODULES)[number];

export interface KitModuleMeta {
  name: KitModuleName;
  description: string;
  srcDir: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  postAddHint?: string;
}

interface PackageJsonShape {
  description?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

const IGNORED_DEV_TYPES = new Set(["@types/react", "@types/react-dom"]);

const POST_ADD_HINTS: Partial<Record<KitModuleName, string>> = {
  pdf: "如需启用 PDF Worker，请按需调用 configurePdfWorker 配置 pdfjs-dist worker 路径",
  pptx: "如需渲染数学公式，请在应用入口引入 katex/dist/katex.min.css",
};

export function isKitModuleName(value: string): value is KitModuleName {
  return (AVAILABLE_MODULES as readonly string[]).includes(value);
}

/**
 * 向上查找包含 packages/<name>/src 的仓库根目录。
 * 先解析符号链接真实路径，确保通过 pnpm release:local 全局链接执行时也能定位到本地源码。
 */
export function resolveWorkspaceRoot(startUrl = import.meta.url): string {
  const realFilePath = realpathSync(fileURLToPath(startUrl));
  let currentDir = path.dirname(realFilePath);

  while (true) {
    const packagesDir = path.join(currentDir, "packages");
    if (
      existsSync(packagesDir) &&
      AVAILABLE_MODULES.every((name) => existsSync(path.join(packagesDir, name, "src")))
    ) {
      return currentDir;
    }

    const parentDir = path.dirname(currentDir);
    if (parentDir === currentDir) {
      throw new Error("未找到本地 Kit 源码目录（packages/{pdf,docx,excel,pptx}/src）");
    }
    currentDir = parentDir;
  }
}

export function loadModuleMeta(
  name: KitModuleName,
  workspaceRoot = resolveWorkspaceRoot(),
): KitModuleMeta {
  const packageDir = path.join(workspaceRoot, "packages", name);
  const srcDir = path.join(packageDir, "src");
  const pkgPath = path.join(packageDir, "package.json");

  if (!existsSync(srcDir) || !existsSync(pkgPath)) {
    throw new Error(`模块 ${name} 源码或 package.json 不存在: ${packageDir}`);
  }

  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8")) as PackageJsonShape;
  const dependencies = { ...(pkg.dependencies ?? {}) };

  // 仅携带模块源码直接需要的第三方 @types（例如 pptx 依赖的 @types/katex）
  const devDependencies: Record<string, string> = {};
  for (const [depName, depVersion] of Object.entries(pkg.devDependencies ?? {})) {
    if (depName.startsWith("@types/") && !IGNORED_DEV_TYPES.has(depName)) {
      devDependencies[depName] = depVersion;
    }
  }

  return {
    name,
    description: pkg.description ?? "",
    srcDir,
    dependencies,
    devDependencies,
    postAddHint: POST_ADD_HINTS[name],
  };
}

export function loadAllModulesMeta(workspaceRoot = resolveWorkspaceRoot()): KitModuleMeta[] {
  return AVAILABLE_MODULES.map((name) => loadModuleMeta(name, workspaceRoot));
}
