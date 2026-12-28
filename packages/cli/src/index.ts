#!/usr/bin/env node
import chalk from "chalk";
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { commands, findCommand } from "./commands/index.js";

function readCliVersion(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const pkgPath = path.resolve(currentDir, "../package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8")) as { version?: string };
  return pkg.version ?? "0.0.0";
}

function showHelp(): void {
  console.log();
  console.log(chalk.bold.cyan(`kit v${readCliVersion()}`));
  console.log();
  console.log("用法:");
  console.log("  kit <命令> [参数]");
  console.log("  kit <项目名称> [create 选项]    # kit create 的简写");
  console.log();
  console.log("命令:");
  for (const cmd of commands) {
    console.log(`  ${chalk.green(cmd.name.padEnd(10))} ${cmd.description}`);
  }
  console.log();
  console.log("全局选项:");
  console.log("  -h, --help     显示帮助信息");
  console.log("  -v, --version  显示版本号");
  console.log();
  console.log(chalk.gray("提示: 运行 'kit create --help' 查看 create 命令的完整选项"));
  console.log();
}

/**
 * 解析命令行参数
 */
function parseArguments(): { command: string; args: string[] } {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === "-h" || args[0] === "--help") {
    return { command: "__help__", args: [] };
  }

  if (args[0] === "-v" || args[0] === "--version") {
    return { command: "__version__", args: [] };
  }

  const command = args[0];

  // 如果第一个参数不是已注册的命令，则视为 create 命令的参数（向后兼容）
  const isRegisteredCommand = commands.some((cmd) => cmd.name === command);
  if (!isRegisteredCommand) {
    return { command: "create", args };
  }

  return { command, args: args.slice(1) };
}

/**
 * 显示错误信息
 */
function showError(message: string): void {
  console.error();
  console.error(chalk.red(`❌ 错误: ${message}`));
  console.error();
  console.error(chalk.gray("💡 提示: 运行 'kit --help' 查看可用命令与选项"));
  console.error();
}

async function main(): Promise<void> {
  const { command, args } = parseArguments();

  if (command === "__help__") {
    showHelp();
    return;
  }

  if (command === "__version__") {
    console.log(`kit v${readCliVersion()}`);
    return;
  }

  const cmd = findCommand(command);
  if (!cmd) {
    showError(`未知命令: ${command}`);
    process.exit(1);
  }

  await cmd.execute(args);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  showError(message);
  process.exit(1);
});
