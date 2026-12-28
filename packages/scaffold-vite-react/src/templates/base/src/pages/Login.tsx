import { Link } from "react-router";

export function Login() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold">登录</h1>
      <p className="text-muted-foreground">请登录后继续访问</p>
      <Link className="underline underline-offset-4 hover:no-underline" to="/">
        返回首页
      </Link>
    </div>
  );
}
