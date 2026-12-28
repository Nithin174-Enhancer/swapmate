"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Heart,
  Inbox,
  LayoutDashboard,
  Package,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, getInitials } from "@/lib/utils";

const ACCOUNT_NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/listings", label: "My Listings", icon: Package },
  { href: "/requests", label: "Requests", icon: Inbox },
  { href: "/saved", label: "Saved Items", icon: Heart },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile & settings", icon: UserRound },
];

/**
 * Shared frame for signed-in account pages: a sidebar on large screens
 * and a horizontally scrollable section switcher on smaller screens.
 */
export function AccountShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-canvas">
      <div className="container-page grid gap-8 py-8 lg:grid-cols-[15rem_1fr] lg:py-10">
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            {user && (
              <div className="flex items-center gap-3 px-2">
                <Avatar className="h-10 w-10">
                  <AvatarImage
                    src={user.profile.avatar_url || undefined}
                    alt={user.profile.full_name}
                  />
                  <AvatarFallback>{getInitials(user.profile.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {user.profile.full_name}
                  </p>
                  <p className="truncate text-xs text-ink-muted">{user.email}</p>
                </div>
              </div>
            )}
            <nav aria-label="Account" className="grid gap-0.5">
              {ACCOUNT_NAV.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-surface text-brand shadow-card ring-1 ring-line"
                        : "text-ink-muted hover:bg-surface/70 hover:text-ink"
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>

        <div className="min-w-0">
          <nav
            aria-label="Account sections"
            className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden"
          >
            {ACCOUNT_NAV.map(({ href, label }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "border-brand bg-brand text-brand-contrast"
                      : "border-line bg-surface text-ink-muted hover:text-ink"
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="animate-fade-in">{children}</div>
        </div>
      </div>
    </div>
  );
}
