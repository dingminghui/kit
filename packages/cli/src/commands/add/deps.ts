import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { KitModuleMeta } from "./modules.js";

export type PackageManager = "pnpm" | "npm" | "yarn" | "bun";

interface TargetPackageJson {
  packageManager?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  [key: string]: unknown;
}

export interface MergeDependenciesResult {
  addedDependencies: string[];
  addedDevDependencies: string[];
  skippedExisting: string[];
  changed: boolean;
}

function sortRecord(record: Record<string, string>): Record<string, string> {
  const sorted: Record<string, string> = {};
  for (const key of Object.keys(record).sort()) {
    sorted[key] = record[key];
  }
  return sorted;
}

export async function mergeModuleDependencies(
  projectDir: string,
  modules: KitModuleMeta[],
): Promise<MergeDependenciesResult> {
  const pkgPath = path.join(projectDir, "package.json");
  if (!existsSync(pkgPath)) {
    throw new Error(
      `当前目录未找到 package.json: ${projectDir}（可使用 --skip-deps 跳过依赖写入）`,
    );
  }

  const raw = await readFile(pkgPath, "utf-8");
  const pkg = JSON.parse(raw) as TargetPackageJson;

  const existingDeps = { ...(pkg.dependencies ?? {}) };
  const existingDevDeps = { ...(pkg.devDependencies ?? {}) };

  const addedDependencies: string[] = [];
  const addedDevDependencies: string[] = [];
  const skippedExisting: string[] = [];

  for (const mod of modules) {
    for (const [depName, depVersion] of Object.entries(mod.dependencies)) {
      if (depName in existingDeps || depName in existingDevDeps) {
        if (!skippedExisting.includes(depName)) {
          skippedExisting.push(depName);
        }
        continue;
      }
      existingDeps[depName] = depVersion;
      addedDependencies.push(`${depName}@${depVersion}`);
    }

    for (const [depName, depVersion] of Object.entries(mod.devDependencies)) {
      if (depName in existingDeps || depName in existingDevDeps) {
        if (!skippedExisting.includes(depName)) {
          skippedExisting.push(depName);
        }
        continue;
      }
      existingDevDeps[depName] = depVersion;
      addedDevDependencies.push(`${depName}@${depVersion}`);
    }
  }

  const changed = addedDependencies.length > 0 || addedDevDependencies.length > 0;
  if (!changed) {
    return {
      addedDependencies,
      addedDevDependencies,
      skippedExisting,
      changed: false,
    };
  }

  if (addedDependencies.length > 0) {
    pkg.dependencies = sortRecord(existingDeps);
  }
  if (addedDevDependencies.length > 0) {
    pkg.devDependencies = sortRecord(existingDevDeps);
  }

  await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf-8");

  return {
    addedDependencies,
    addedDevDependencies,
    skippedExisting,
    changed: true,
  };
}

export async function detectPackageManager(projectDir: string): Promise<PackageManager> {
  if (existsSync(path.join(projectDir, "pnpm-lock.yaml"))) {
    return "pnpm";
  }
  if (existsSync(path.join(projectDir, "yarn.lock"))) {
    return "yarn";
  }
  if (
    existsSync(path.join(projectDir, "bun.lockb")) ||
    existsSync(path.join(projectDir, "bun.lock"))
  ) {
    return "bun";
  }
  if (existsSync(path.join(projectDir, "package-lock.json"))) {
    return "npm";
  }

  const pkgPath = path.join(projectDir, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(await readFile(pkgPath, "utf-8")) as TargetPackageJson;
      const pm = pkg.packageManager?.split("@")[0];
      if (pm === "pnpm" || pm === "npm" || pm === "yarn" || pm === "bun") {
        return pm;
      }
    } catch {
      // 忽略解析失败，回退默认包管理器
    }
  }

  return "pnpm";
}

export function runPackageInstall(
  projectDir: string,
  packageManager: PackageManager,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(packageManager, ["install"], {
      cwd: projectDir,
      stdio: ["ignore", "inherit", "inherit"],
    });

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${packageManager} install 退出码: ${code}`));
      }
    });

    child.on("error", reject);
  });
}
