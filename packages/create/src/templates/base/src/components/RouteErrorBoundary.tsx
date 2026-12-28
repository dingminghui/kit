import { ErrorFallback } from "@/components/ErrorFallback";
import { NotFound } from "@/pages/NotFound";
import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router";

function resolveRouteError(error: unknown): Error {
  if (isRouteErrorResponse(error)) {
    return new Error(`请求失败 (${error.status})`);
  }

  if (error instanceof Error) {
    return error;
  }

  return new Error("页面发生未知错误");
}

export function RouteErrorBoundary() {
  const error = useRouteError();
  const navigate = useNavigate();

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFound />;
  }

  return (
    <ErrorFallback
      error={resolveRouteError(error)}
      resetErrorBoundary={() => {
        void navigate(0);
      }}
    />
  );
}
