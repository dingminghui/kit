import chalk from "chalk";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import type { Command } from "../types.js";
import { DEFAULT_TARGET_DIR, parseAddArgs } from "./args.js";
import { copyModuleSource, hasExistingFiles } from "./copy.js";
import { detectPackageManager, mergeModuleDependencies, runPackageInstall } from "./deps.js";
import {
  AVAILABLE_MODULES,
  isKitModuleName,
  loadAllModulesMeta,
  loadModuleMeta,
  resolveWorkspaceRoot,
  type KitModuleMeta,
  type KitModuleName,
} from "./modules.js";

function showAddHelp(): void {
  const modules = loadAllModulesMeta();

  console.log();
  console.log(chalk.bold.cyan("kit add - 将模块源码复制到当前项目"));
  console.log();
  console.log("用法:");
  console.log("  kit add <模块...> [选项]");
  console.log("  kit add --all [选项]");
  console.log();
  console.log("可用模块:");
  for (const mod of modules) {
    console.log(`  ${chalk.green(mod.name.padEnd(8))} ${mod.description}`);
  }
  console.log();
  console.log("选项:");
  console.log("  --all                 添加全部可用模块");
  console.log(`  -d, --dir <路径>      指定目标根目录（默认: ${DEFAULT_TARGET_DIR}）`);
  console.log("  --cwd <路径>          指定目标项目目录（默认: 当前工作目录）");
  console.log("  -f, --overwrite       目标目录已存在时强制覆盖");
  console.log("  --no-install          写入 package.json 后不自动安装依赖");
  console.log("  --skip-deps           仅复制源码，不修改 package.json 也不安装依赖");
  console.log("  -h, --help            显示帮助信息");
  console.log();
  console.log("示例:");
  console.log("  kit add pptx");
  console.log("  kit add pdf docx excel pptx");
  console.log("  kit add --all --no-install");
  console.log("  kit add pptx --dir src/libs --overwrite");
  console.log();
}

function resolveRequestedModules(names: string[], all: boolean): KitModuleName[] {
  if (all) {
    return [...AVAILABLE_MODULES];
  }

  const invalid = names.filter((name) => !isKitModuleName(name));
  if (invalid.length > 0) {
    throw new Error(
      `不支持的模块: ${invalid.join(", ")}。可用模块: ${AVAILABLE_MODULES.join(", ")}`,
    );
  }

  return names as KitModuleName[];
}

export async function runAdd(args: string[], defaultCwd = process.cwd()): Promise<void> {
  const options = parseAddArgs(args, defaultCwd);

  if (options.help || (!options.all && options.modules.length === 0)) {
    showAddHelp();
    return;
  }

  const moduleNames = resolveRequestedModules(options.modules, options.all);
  const workspaceRoot = resolveWorkspaceRoot();
  const modulesMeta: KitModuleMeta[] = moduleNames.map((name) =>
    loadModuleMeta(name, workspaceRoot),
  );
  const projectDir = path.resolve(options.cwd);
  const targetBaseDir = path.resolve(projectDir, options.dir);

  if (!options.skipDeps && !existsSync(path.join(projectDir, "package.json"))) {
    throw new Error(
      `当前目录未找到 package.json: ${projectDir}（可使用 --skip-deps 跳过依赖写入）`,
    );
  }

  // 先统一校验所有目标目录冲突，避免复制一半才失败
  if (!options.overwrite) {
    const conflicts: string[] = [];
    for (const mod of modulesMeta) {
      const targetDir = path.join(targetBaseDir, mod.name);
      if (await hasExistingFiles(targetDir)) {
        conflicts.push(path.relative(projectDir, targetDir) || targetDir);
      }
    }
    if (conflicts.length > 0) {
      throw new Error(
        `以下目标目录已存在且非空: ${conflicts.join(", ")}（如需覆盖请添加 --overwrite）`,
      );
    }
  }

  console.log();
  const copiedSummaries: Array<{ mod: KitModuleMeta; relDir: string; fileCount: number }> = [];

  for (const mod of modulesMeta) {
    const targetDir = path.join(targetBaseDir, mod.name);
    const result = await copyModuleSource(mod.srcDir, targetDir, options.overwrite);
    const relDir = path.relative(projectDir, result.targetDir) || result.targetDir;
    copiedSummaries.push({ mod, relDir, fileCount: result.copiedFiles.length });
    console.log(
      `${chalk.green("✔")} 已复制 ${chalk.bold(mod.name)} 源码到 ${chalk.cyan(relDir)} (${result.copiedFiles.length} 个文件)`,
    );
  }

  if (!options.skipDeps) {
    const depResult = await mergeModuleDependencies(projectDir, modulesMeta);

    if (depResult.changed) {
      const addedCount = depResult.addedDependencies.length + depResult.addedDevDependencies.length;
      console.log(`${chalk.green("✔")} 已向 package.json 写入 ${addedCount} 个依赖`);

      if (options.install) {
        const pm = await detectPackageManager(projectDir);
        console.log(chalk.gray(`⏳ 正在使用 ${pm} 安装依赖...`));
        await runPackageInstall(projectDir, pm);
        console.log(`${chalk.green("✔")} 依赖安装完成`);
      } else {
        const pm = await detectPackageManager(projectDir);
        console.log(chalk.yellow(`⚠ 已跳过自动安装，请手动执行: ${pm} install`));
      }
    } else {
      console.log(chalk.gray("• 所需依赖均已存在于 package.json，无需修改"));
    }
  }

  const hints = copiedSummaries
    .map((item) => item.mod.postAddHint)
    .filter((hint): hint is string => Boolean(hint));

  if (hints.length > 0) {
    console.log();
    for (const hint of hints) {
      console.log(chalk.gray(`💡 ${hint}`));
    }
  }

  console.log();
}

export const addCommand: Command = {
  name: "add",
  description: "复制 pdf / docx / excel / pptx 模块源码到当前项目",
  usage: "kit add <模块...> [选项]",
  async execute(args: string[]): Promise<void> {
    await runAdd(args);
  },
};
