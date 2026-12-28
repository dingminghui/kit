import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

interface PackageManifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  templateVersions?: Record<string, string>;
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const createDir = path.resolve(currentDir, "..");
const repoRoot = path.resolve(createDir, "../..");

async function readManifest(filePath: string): Promise<PackageManifest> {
  return JSON.parse(await readFile(filePath, "utf8")) as PackageManifest;
}

describe("workspace 依赖版本一致性", () => {
  it("跨包共享依赖与 templateVersions 版本号保持一致", async () => {
    const [rootPkg, cliPkg, createPkg] = await Promise.all([
      readManifest(path.join(repoRoot, "package.json")),
      readManifest(path.join(repoRoot, "packages/cli/package.json")),
      readManifest(path.join(createDir, "package.json")),
    ]);

    const sources: Array<[string, Record<string, string> | undefined]> = [
      ["root.devDependencies", rootPkg.devDependencies],
      ["@kit/cli.dependencies", cliPkg.dependencies],
      ["@kit/cli.devDependencies", cliPkg.devDependencies],
      ["@kit/create.dependencies", createPkg.dependencies],
      ["@kit/create.devDependencies", createPkg.devDependencies],
      ["@kit/create.templateVersions", createPkg.templateVersions],
    ];

    const seen = new Map<string, Array<{ source: string; version: string }>>();
    for (const [source, deps] of sources) {
      if (!deps) continue;
      for (const [name, version] of Object.entries(deps)) {
        if (version.startsWith("workspace:")) continue;
        const list = seen.get(name) ?? [];
        list.push({ source, version });
        seen.set(name, list);
      }
    }

    const mismatches: string[] = [];
    for (const [name, entries] of seen) {
      const versions = new Set(entries.map((e) => e.version));
      if (versions.size > 1) {
        const detail = entries.map((e) => `${e.source}=${e.version}`).join(", ");
        mismatches.push(`${name}: ${detail}`);
      }
    }

    assert.deepEqual(mismatches, [], `发现不一致的依赖版本:\n${mismatches.join("\n")}`);
  });

  it("templateVersions 均使用 ^ 版本范围且全部被模板使用", async () => {
    const createPkg = await readManifest(path.join(createDir, "package.json"));
    const templateVersions = createPkg.templateVersions ?? {};

    const invalidRanges = Object.entries(templateVersions)
      .filter(([, version]) => !/^\^\d+\.\d+\.\d+$/.test(version))
      .map(([name, version]) => `${name}=${version}`);
    assert.deepEqual(
      invalidRanges,
      [],
      `以下 templateVersions 未使用 ^x.y.z 格式: ${invalidRanges.join(", ")}`,
    );

    const [generatorSrc, apiExtras, mswExtras, playwrightExtras] = await Promise.all([
      readFile(path.join(createDir, "src/generator.ts"), "utf8"),
      readFile(path.join(createDir, "src/templates/api/package.json.extras"), "utf8"),
      readFile(path.join(createDir, "src/templates/msw/package.json.extras"), "utf8"),
      readFile(path.join(createDir, "src/templates/playwright/package.json.extras"), "utf8"),
    ]);
    const combined = [generatorSrc, apiExtras, mswExtras, playwrightExtras].join("\n");

    const unused = Object.keys(templateVersions).filter((name) => !combined.includes(name));
    assert.deepEqual(unused, [], `以下 templateVersions 未被模板引用: ${unused.join(", ")}`);
  });
});
