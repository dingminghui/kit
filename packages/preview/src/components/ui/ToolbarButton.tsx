import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import { cn } from "../../utils/cn.js";

export interface ToolbarButtonProps extends Omit<ComponentPropsWithoutRef<"button">, "children"> {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  children: ReactNode;
  active?: boolean;
  expanded?: boolean;
}

export function ToolbarButton({
  ref,
  label,
  children,
  active,
  expanded,
  disabled,
  className,
  onClick,
  ...rest
}: ToolbarButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      aria-expanded={expanded}
      disabled={disabled}
      className={cn(
        "inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md px-1.5 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent [&_svg]:size-4",
        active && "bg-primary text-primary-foreground hover:bg-primary/90",
        className,
      )}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  );
}
