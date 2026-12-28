import { Link } from "react-router";

export function About() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold">关于</h1>
      <p className="text-muted-foreground">基于 Vite + React 19 + TypeScript 5 构建</p>
      <Link className="underline underline-offset-4 hover:no-underline" to="/">
        返回首页
      </Link>
    </div>
  );
}
