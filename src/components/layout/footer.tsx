import Link from "next/link";
import { Repeat2 } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-stone-200/80 bg-white dark:border-stone-800 dark:bg-stone-950">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2">
          <Link href="/" className="flex items-center gap-2 text-base font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0D9488] text-white">
              <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>SwapMate</span>
          </Link>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Give unused items a second life with neighbors you trust.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6 text-sm text-stone-600 dark:text-stone-400"
        >
          <Link href="/browse" className="hover:text-[#0D9488] transition-colors">
            Browse items
          </Link>
          <Link href="/#how-it-works" className="hover:text-[#0D9488] transition-colors">
            How it works
          </Link>
          <Link href="/items/new" className="hover:text-[#0D9488] transition-colors">
            List an item
          </Link>
          <Link href="/dashboard" className="hover:text-[#0D9488] transition-colors">
            Dashboard
          </Link>
        </nav>
      </div>
    </footer>
  );
}
