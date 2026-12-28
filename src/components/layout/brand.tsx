import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand text-brand-contrast",
        className
      )}
      aria-hidden="true"
    >
      <ArrowLeftRight className="h-4 w-4" strokeWidth={2.5} />
    </span>
  );
}

export function BrandLogo({
  className,
  href = "/",
  inverted = false,
}: {
  className?: string;
  href?: string;
  inverted?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label="SwapMate home"
      className={cn(
        "flex items-center gap-2.5 rounded-md text-[1.0625rem] font-bold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary focus-visible:ring-offset-2",
        inverted ? "text-white" : "text-ink",
        className
      )}
    >
      <BrandMark className={inverted ? "bg-white text-brand" : undefined} />
      <span>
        Swap<span className={inverted ? "text-white/80" : "text-brand"}>Mate</span>
      </span>
    </Link>
  );
}
