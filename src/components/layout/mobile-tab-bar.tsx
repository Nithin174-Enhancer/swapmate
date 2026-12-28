"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Heart, Inbox, Plus, UserRound } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/browse", label: "Explore", icon: Compass, match: ["/browse"] },
  { href: "/saved", label: "Saved", icon: Heart, match: ["/saved"] },
  { href: "/items/new", label: "List", icon: Plus, match: ["/items/new"], primary: true },
  { href: "/requests", label: "Requests", icon: Inbox, match: ["/requests"] },
  {
    href: "/dashboard",
    label: "Account",
    icon: UserRound,
    match: ["/dashboard", "/listings", "/profile", "/notifications"],
  },
];

/** Familiar bottom tab bar for signed-in users on small screens. */
export function MobileTabBar() {
  const { user } = useAuth();
  const pathname = usePathname();

  if (!user) return null;

  return (
    <>
      <div className="h-16 md:hidden" aria-hidden="true" />
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid h-16 grid-cols-5">
          {TABS.map(({ href, label, icon: Icon, match, primary }) => {
            const active = match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                    active ? "text-brand" : "text-ink-muted"
                  )}
                >
                  {primary ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand text-brand-contrast">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  ) : (
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  )}
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
