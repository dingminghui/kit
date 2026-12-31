export interface AddOptions {
  modules: string[];
  all: boolean;
  dir: string;
  cwd: string;
  overwrite: boolean;
  install: boolean;
  skipDeps: boolean;
  help: boolean;
}

export const DEFAULT_TARGET_DIR = "src/libs";

function takeNextValue(args: string[], index: number, flag: string): string {
  const value = args[index + 1];
  if (!value || value.startsWith("-")) {
    throw new Error(`选项 ${flag} 缺少路径参数`);
  }
  return value;
}

export function parseAddArgs(args: string[], defaultCwd: string): AddOptions {
  const modules: string[] = [];
  let all = false;
  let dir = DEFAULT_TARGET_DIR;
  let cwd = defaultCwd;
  let overwrite = false;
  let install = true;
  let skipDeps = false;
  let help = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];

    if (arg === "-h" || arg === "--help") {
      help = true;
      continue;
    }

    if (arg === "--all") {
      all = true;
      continue;
    }

    if (arg === "-f" || arg === "--force" || arg === "--overwrite") {
      overwrite = true;
      continue;
    }

    if (arg === "--no-install") {
      install = false;
      continue;
    }

    if (arg === "--skip-deps") {
      skipDeps = true;
      install = false;
      continue;
    }

    if (arg === "-d" || arg === "--dir") {
      dir = takeNextValue(args, i, arg);
      i += 1;
      continue;
    }

    if (arg.startsWith("--dir=")) {
      dir = arg.slice("--dir=".length);
      if (!dir) {
        throw new Error("选项 --dir 缺少路径参数");
      }
      continue;
    }

    if (arg === "--cwd") {
      cwd = takeNextValue(args, i, arg);
      i += 1;
      continue;
    }

    if (arg.startsWith("--cwd=")) {
      cwd = arg.slice("--cwd=".length);
      if (!cwd) {
        throw new Error("选项 --cwd 缺少路径参数");
      }
      continue;
    }

    if (arg.startsWith("-")) {
      throw new Error(`未知选项: ${arg}`);
    }

    if (!modules.includes(arg)) {
      modules.push(arg);
    }
  }

  return {
    modules,
    all,
    dir,
    cwd,
    overwrite,
    install,
    skipDeps,
    help,
  };
}
