import { cn } from "@/libs/utils";
import { Loader2 } from "lucide-react";

export interface PageLoaderProps {
  label?: string;
  className?: string;
}

export function PageLoader({ label = "加载中...", className }: PageLoaderProps) {
  return (
    <div
      aria-live="polite"
      className={cn(
        "flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-muted-foreground",
        className,
      )}
      role="status"
    >
      <Loader2 aria-hidden="true" className="size-6 animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
