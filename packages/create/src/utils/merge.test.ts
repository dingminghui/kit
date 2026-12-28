import fs from "fs-extra";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { mergePackageJsonExtras } from "./merge.js";

describe("mergePackageJsonExtras", () => {
  it("合并依赖、追加脚本并保持 2 空格缩进", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "kit-merge-test-"));
    const pkgPath = path.join(dir, "package.json");

    try {
      await fs.writeJson(
        pkgPath,
        {
          name: "demo",
          scripts: { validate: "pnpm run lint" },
          dependencies: { react: "^19.2.0" },
          devDependencies: {},
        },
        { spaces: 2 },
      );

      await mergePackageJsonExtras(
        pkgPath,
        {
          dependencies: { axios: true },
          devDependencies: { msw: true },
          scripts: {
            "dev:mock": "vite --mode mock",
            "+validate": "pnpm run test:ci",
          },
        },
        { axios: "^1.7.0", msw: "^2.12.3" },
      );

      const raw = await fs.readFile(pkgPath, "utf8");
      assert.ok(!raw.includes("\t"), "package.json 不应包含 tab 缩进");

      const updated = JSON.parse(raw) as {
        dependencies: Record<string, string>;
        devDependencies: Record<string, string>;
        scripts: Record<string, string>;
      };
      assert.equal(updated.dependencies.axios, "^1.7.0");
      assert.equal(updated.devDependencies.msw, "^2.12.3");
      assert.equal(updated.scripts["dev:mock"], "vite --mode mock");
      assert.equal(updated.scripts.validate, "pnpm run lint && pnpm run test:ci");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
