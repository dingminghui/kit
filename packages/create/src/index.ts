import process from "node:process";
import { generateProject } from "./generator.js";
import { collectOptions, parseCreateArgs, showCreateHelp, showWelcome } from "./prompts.js";

/**
 * 运行 create 命令创建新项目
 * @param argsOrProjectName - CLI 参数列表或可选的项目名称
 */
export async function runCreate(argsOrProjectName?: string | string[]): Promise<void> {
  const cliArgs = Array.isArray(argsOrProjectName)
    ? parseCreateArgs(argsOrProjectName)
    : argsOrProjectName
      ? { projectName: argsOrProjectName }
      : {};

  if (cliArgs.help) {
    showCreateHelp();
    return;
  }

  showWelcome();

  const options = await collectOptions(cliArgs);
  if (!options) {
    process.exit(0);
  }

  await generateProject(options);
}
