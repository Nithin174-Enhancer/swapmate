import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-24 w-full rounded-md border border-line bg-surface px-3 py-2.5 text-sm leading-relaxed text-ink transition-[border-color,box-shadow] placeholder:text-ink-subtle hover:border-line-strong focus-visible:border-brand-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-secondary/20 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
