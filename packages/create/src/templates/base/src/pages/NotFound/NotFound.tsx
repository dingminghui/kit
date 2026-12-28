import { Link } from "react-router";

export function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="text-muted-foreground">页面不存在或已被移除</p>
      <Link className="underline underline-offset-4 hover:no-underline" to="/">
        返回首页
      </Link>
    </div>
  );
}
