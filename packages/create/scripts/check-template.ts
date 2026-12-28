import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { generateProject } from "../src/generator.js";

const features = process.argv.slice(2);
const originalDirectory = process.cwd();
const directory = await mkdtemp(path.join(tmpdir(), "kit-scaffold-"));
const projectName = "template-check";
const description = "Scaffold verification";
const projectDirectory = path.join(directory, projectName);

function runPnpm(...args: string[]): void {
  const result = spawnSync("pnpm", args, { cwd: projectDirectory, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`pnpm ${args.join(" ")} failed (${result.signal ?? result.status})`);
  }
}

try {
  process.chdir(directory);
  await generateProject({ projectName, description, features });

  await access(path.join(projectDirectory, ".git"));
  await access(path.join(projectDirectory, ".editorconfig"));
  for (const page of ["Home", "About", "Login", "NotFound"]) {
    await access(path.join(projectDirectory, "src/pages", page, "index.ts"));
    await access(path.join(projectDirectory, "src/pages", page, "components", "index.ts"));
    await access(path.join(projectDirectory, "src/pages", page, "hooks", "index.ts"));
  }
  for (const component of ["ErrorFallback.tsx", "RouteErrorBoundary.tsx", "PageLoader.tsx"]) {
    await access(path.join(projectDirectory, "src/components", component));
  }
  const indexHtml = await readFile(path.join(projectDirectory, "index.html"), "utf8");
  assert.ok(indexHtml.includes("viewport-fit=cover"), "index.html 缺少 viewport-fit=cover");
  assert.ok(indexHtml.includes("telephone=no"), "index.html 缺少 format-detection telephone=no");
  const components = JSON.parse(
    await readFile(path.join(projectDirectory, "components.json"), "utf8"),
  );
  assert.equal(components.style, "radix-nova");
  assert.equal(components.rsc, false);
  assert.equal(components.tsx, true);
  assert.equal(components.iconLibrary, "lucide");
  assert.equal(components.tailwind.css, "src/global.css");
  assert.equal(components.tailwind.config, "");
  assert.equal(components.tailwind.cssVariables, true);
  assert.deepEqual(components.aliases, {
    components: "@/components",
    utils: "@/libs/utils",
    ui: "@/components/ui",
    lib: "@/libs",
    hooks: "@/hooks",
  });

  const { cn } = await import(path.join(projectDirectory, "src/libs/utils.ts"));
  assert.equal(cn("px-2", { hidden: false, flex: true }, "px-4"), "flex px-4");

  const { dependencies, devDependencies, scripts } = JSON.parse(
    await readFile(path.join(projectDirectory, "package.json"), "utf8"),
  );
  for (const name of [
    "zustand",
    "sonner",
    "radix-ui",
    "lucide-react",
    "clsx",
    "tailwind-merge",
    "class-variance-authority",
    "tw-animate-css",
  ]) {
    assert.ok(dependencies[name], `dependencies 缺少 ${name}`);
  }
  assert.ok(devDependencies.shadcn, "devDependencies 缺少 shadcn");
  assert.equal(scripts.dev, "vite --open --mode develop");
  const environments = [
    ["develop", "build:develop", "https://develop-api.example.com"],
    ["uat", "build:uat", "https://uat-api.example.com"],
    ["production", "build", "https://api.example.com"],
  ] as const;
  for (const [mode, script, url] of environments) {
    const env = await readFile(path.join(projectDirectory, `.env.${mode}`), "utf8");
    assert.ok(
      env.split(/\r?\n/).includes(`VITE_BASE_URL=${url}`),
      `.env.${mode} 的 API 地址不正确`,
    );
    assert.equal(scripts[script], `vite build --mode ${mode}`);
  }

  const agents = await readFile(path.join(projectDirectory, "AGENTS.md"), "utf8");
  assert.ok(agents.includes(projectName) && agents.includes(description), "AGENTS.md 渲染不完整");
  const gitignore = await readFile(path.join(projectDirectory, ".gitignore"), "utf8");
  const entries = gitignore.split(/\r?\n/);
  for (const entry of ["AGENTS.md", "CLAUDE.md", ".cursor/", ".cursorrules", ".codex/"]) {
    assert.ok(entries.includes(entry), `.gitignore 缺少 ${entry}`);
  }

  if (features.includes("msw")) {
    await access(path.join(projectDirectory, "public", "mockServiceWorker.js"));
  }

  if (features.includes("playwright")) {
    const installOptions = process.env.GITHUB_ACTIONS === "true" ? ["--with-deps"] : [];
    runPnpm("exec", "playwright", "install", "--only-shell", ...installOptions, "chromium");
  }

  runPnpm("run", "validate");
  for (const [, script] of environments) {
    runPnpm("run", script);
  }
} finally {
  process.chdir(originalDirectory);
  await rm(directory, { recursive: true, force: true });
}
