import { Link } from "react-router";

export function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold">首页</h1>
      <p className="text-muted-foreground">欢迎使用 Kit Vite React 项目</p>
      <Link className="underline underline-offset-4 hover:no-underline" to="/about">
        关于页面
      </Link>
    </div>
  );
}
