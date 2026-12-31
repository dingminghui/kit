import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";

const IGNORED_ENTRIES = new Set([".DS_Store", "Thumbs.db"]);

export interface CopyModuleResult {
  targetDir: string;
  copiedFiles: string[];
}

export async function hasExistingFiles(dir: string): Promise<boolean> {
  if (!existsSync(dir)) {
    return false;
  }
  const entries = await readdir(dir);
  return entries.some((entry) => !IGNORED_ENTRIES.has(entry));
}

async function copyDirRecursive(
  srcDir: string,
  destDir: string,
  rootDestDir: string,
  copiedFiles: string[],
): Promise<void> {
  await mkdir(destDir, { recursive: true });
  const entries = await readdir(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    if (IGNORED_ENTRIES.has(entry.name)) {
      continue;
    }

    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      await copyDirRecursive(srcPath, destPath, rootDestDir, copiedFiles);
      continue;
    }

    if (entry.isFile()) {
      await copyFile(srcPath, destPath);
      copiedFiles.push(path.relative(rootDestDir, destPath));
    }
  }
}

export async function copyModuleSource(
  srcDir: string,
  targetDir: string,
  overwrite: boolean,
): Promise<CopyModuleResult> {
  const exists = await hasExistingFiles(targetDir);
  if (exists && !overwrite) {
    throw new Error(`目标目录已存在且非空: ${targetDir}（如需覆盖请添加 --overwrite）`);
  }

  if (exists && overwrite) {
    await rm(targetDir, { recursive: true, force: true });
  }

  const copiedFiles: string[] = [];
  await copyDirRecursive(srcDir, targetDir, targetDir, copiedFiles);
  copiedFiles.sort();

  return {
    targetDir,
    copiedFiles,
  };
}
