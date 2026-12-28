import { ErrorFallback } from "@/components/ErrorFallback";
import { queryClient } from "@/libs/query-client";
import { router } from "@/routes";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ErrorBoundary } from "react-error-boundary";
import { RouterProvider } from "react-router";
import { Toaster } from "sonner";

export function App() {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster position="top-center" richColors />
        <ReactQueryDevtools />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
