import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../utils/cn.js";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon?: LucideIcon };

export function ToolbarButton({ label, icon: Icon, children, className, ...props }: Props) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn("tool", className)}
      {...props}
    >
      {Icon && <Icon size={16} aria-hidden />}
      {children ?? (!Icon && label)}
    </button>
  );
}
