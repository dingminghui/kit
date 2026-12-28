import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import prompts from "prompts";

export const AVAILABLE_FEATURES = ["playwright", "msw", "api"] as const;
export type FeatureName = (typeof AVAILABLE_FEATURES)[number];

export interface ProjectOptions {
  projectName: string;
  description: string;
  features: string[];
  install?: boolean;
  gitInit?: boolean;
}

export interface CreateCliArgs {
  projectName?: string;
  description?: string;
  features?: string[];
  yes?: boolean;
  install?: boolean;
  gitInit?: boolean;
  help?: boolean;
}

const DEFAULT_DESCRIPTION = "一个基于 Vite 的 React 项目";
const PROJECT_NAME_PATTERN = /^[a-z0-9_-]+$/;

export function validateProjectName(value: string): true | string {
  if (!value) return "项目名称不能为空";
  if (!PROJECT_NAME_PATTERN.test(value)) {
    return "项目名称只能包含小写字母、数字、连字符和下划线";
  }
  const targetDir = path.resolve(process.cwd(), value);
  if (fs.existsSync(targetDir) && fs.readdirSync(targetDir).length > 0) {
    return `目录 ${value} 已存在且不为空`;
  }
  return true;
}

export function parseCreateArgs(args: string[]): CreateCliArgs {
  const result: CreateCliArgs = {};

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];

    if (arg === "-h" || arg === "--help") {
      result.help = true;
      continue;
    }

    if (arg === "-y" || arg === "--yes") {
      result.yes = true;
      continue;
    }

    if (arg === "--no-install") {
      result.install = false;
      continue;
    }

    if (arg === "--no-git") {
      result.gitInit = false;
      continue;
    }

    if (arg === "-d" || arg === "--description") {
      const value = args[i + 1];
      if (!value || value.startsWith("-")) {
        throw new Error(`${arg} 需要提供项目描述`);
      }
      result.description = value;
      i += 1;
      continue;
    }

    if (arg.startsWith("--description=")) {
      result.description = arg.slice("--description=".length);
      continue;
    }

    if (arg === "-f" || arg === "--features") {
      const value = args[i + 1];
      if (!value || value.startsWith("-")) {
        throw new Error(`${arg} 需要提供功能列表（例如 api,msw）`);
      }
      result.features = parseFeatureList(value);
      i += 1;
      continue;
    }

    if (arg.startsWith("--features=")) {
      result.features = parseFeatureList(arg.slice("--features=".length));
      continue;
    }

    if (arg.startsWith("-")) {
      throw new Error(`未知选项: ${arg}（运行 'kit create --help' 查看可用选项）`);
    }

    if (!result.projectName) {
      result.projectName = arg;
    } else {
      throw new Error(`多余的参数: ${arg}`);
    }
  }

  return result;
}

function parseFeatureList(raw: string): string[] {
  if (!raw.trim() || raw.trim() === "none") return [];

  const items = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const invalid = items.filter((item) => !AVAILABLE_FEATURES.includes(item as FeatureName));
  if (invalid.length > 0) {
    throw new Error(
      `不支持的可选功能: ${invalid.join(", ")}。可选值: ${AVAILABLE_FEATURES.join(", ")}`,
    );
  }

  return Array.from(new Set(items));
}

export function showCreateHelp(): void {
  console.log();
  console.log(chalk.bold.cyan("用法: kit create [项目名称] [选项]"));
  console.log();
  console.log("选项:");
  console.log("  -d, --description <文本>   指定项目描述");
  console.log("  -f, --features <列表>      逗号分隔的可选功能: api, msw, playwright");
  console.log("  -y, --yes                  跳过交互确认，使用默认值（需指定项目名称）");
  console.log("  --no-install               跳过依赖安装");
  console.log("  --no-git                   跳过 git init");
  console.log("  -h, --help                 显示帮助信息");
  console.log();
  console.log(chalk.gray("示例:"));
  console.log(chalk.gray("  kit create my-app"));
  console.log(chalk.gray("  kit create my-app -f api,msw --yes"));
  console.log(chalk.gray("  kit create my-app --no-install --no-git -y"));
  console.log();
}

export function showWelcome(): void {
  console.log();
  console.log(chalk.bold.cyan("🚀 创建 Vite + React + TypeScript 项目"));
  console.log();
}

export async function collectOptions(
  input?: string | CreateCliArgs,
): Promise<ProjectOptions | null> {
  const cliArgs: CreateCliArgs = typeof input === "string" ? { projectName: input } : (input ?? {});
  let cancelled = false;

  if (cliArgs.projectName !== undefined) {
    const validation = validateProjectName(cliArgs.projectName);
    if (validation !== true) {
      throw new Error(validation);
    }
  }

  if (cliArgs.yes) {
    if (!cliArgs.projectName) {
      throw new Error("使用 --yes 非交互模式时必须提供项目名称，例如: kit create my-app --yes");
    }

    return {
      projectName: cliArgs.projectName,
      description: cliArgs.description ?? DEFAULT_DESCRIPTION,
      features: cliArgs.features ?? [],
      install: cliArgs.install ?? true,
      gitInit: cliArgs.gitInit ?? true,
    };
  }

  const questions: prompts.PromptObject[] = [];

  if (cliArgs.projectName === undefined) {
    questions.push({
      type: "text",
      name: "projectName",
      message: "项目名称:",
      validate: (value: string) => validateProjectName(value),
    });
  }

  if (cliArgs.description === undefined) {
    questions.push({
      type: "text",
      name: "description",
      message: "项目描述:",
      initial: DEFAULT_DESCRIPTION,
    });
  }

  if (cliArgs.features === undefined) {
    questions.push({
      type: "multiselect",
      name: "features",
      message: "选择可选功能（空格选择，回车确认）:",
      choices: [
        {
          title: "Playwright - E2E 测试框架",
          value: "playwright",
          description: "添加 Playwright 配置和示例测试",
        },
        {
          title: "MSW - Mock Service Worker",
          value: "msw",
          description: "添加 MSW 配置用于 API Mock",
        },
        {
          title: "API 请求层 (axios)",
          value: "api",
          description: "封装请求与 user 示例",
        },
      ],
    });
  }

  const response =
    questions.length > 0
      ? await prompts(questions, {
          onCancel: () => {
            cancelled = true;
            return false;
          },
        })
      : {};

  const projectName = cliArgs.projectName ?? (response.projectName as string | undefined);
  if (cancelled || !projectName) return null;

  const { confirmed } = await prompts({
    type: "confirm",
    name: "confirmed",
    message: "确认创建项目?",
    initial: true,
  });

  if (!confirmed) return null;

  return {
    projectName,
    description: cliArgs.description ?? (response.description as string) ?? DEFAULT_DESCRIPTION,
    features: cliArgs.features ?? (response.features as string[]) ?? [],
    install: cliArgs.install ?? true,
    gitInit: cliArgs.gitInit ?? true,
  };
}
