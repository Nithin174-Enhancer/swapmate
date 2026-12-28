"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Bell,
  Compass,
  Heart,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  Search,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { BrandLogo } from "@/components/layout/brand";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, getInitials } from "@/lib/utils";

const emptySubscribe = () => () => {};

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = query.trim();
        router.push(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : "/browse");
      }}
      className={cn("relative", className)}
    >
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
        aria-hidden="true"
      />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search textbooks, calculators, bikes…"
        aria-label="Search listings"
        className="h-10 w-full rounded-md border border-line bg-surface-sunken pl-9 pr-3 text-sm text-ink transition-[border-color,background-color,box-shadow] placeholder:text-ink-subtle hover:border-line-strong focus:border-brand-secondary focus:bg-surface focus:outline-none focus:ring-3 focus:ring-brand-secondary/20"
      />
    </form>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  badge,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  badge?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary",
        active ? "text-brand" : "text-ink-muted hover:bg-surface-sunken hover:text-ink"
      )}
    >
      <Icon className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      <span className="hidden xl:inline">{label}</span>
      <span className="sr-only xl:hidden">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="absolute right-1 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-none text-brand-contrast xl:static xl:ml-0.5">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {active && (
        <span className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-brand" aria-hidden="true" />
      )}
    </Link>
  );
}

export function Navbar() {
  const { user, savedIds, logout } = useAuth();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [openPath, setOpenPath] = React.useState<string | null>(null);
  const mobileOpen = openPath === pathname;
  const isDark = mounted && theme === "dark";

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const toggleMobile = () =>
    setOpenPath((prev) => (prev === pathname ? null : pathname));
  const closeMobile = () => setOpenPath(null);

  const isAuthPage = pathname === "/login" || pathname === "/signup";
  const showSearch = !pathname.startsWith("/browse") && !isAuthPage;

  const mobileLinks = user
    ? [
        { href: "/browse", label: "Explore", icon: Compass },
        { href: "/items/new", label: "List an Item", icon: Plus },
        { href: "/requests", label: "Requests", icon: Inbox },
        { href: "/saved", label: "Saved Items", icon: Heart },
        { href: "/notifications", label: "Notifications", icon: Bell },
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/listings", label: "My Listings", icon: Package },
        { href: "/profile", label: "Profile", icon: UserRound },
      ]
    : [
        { href: "/browse", label: "Explore", icon: Compass },
        { href: "/items/new", label: "List an Item", icon: Plus },
      ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
      <div className="container-page flex h-16 items-center gap-4 lg:gap-6">
        <BrandLogo />

        {showSearch && <NavSearch className="hidden max-w-md flex-1 md:block" />}
        {!showSearch && <div className="hidden flex-1 md:block" />}

        {/* Desktop navigation */}
        <nav aria-label="Primary" className="ml-auto hidden items-center gap-1 md:flex">
          <NavLink
            href="/browse"
            label="Explore"
            icon={Compass}
            active={isActive(pathname, "/browse")}
          />
          {user ? (
            <>
              <NavLink
                href="/requests"
                label="Requests"
                icon={Inbox}
                active={isActive(pathname, "/requests")}
              />
              <NavLink
                href="/saved"
                label="Saved"
                icon={Heart}
                active={isActive(pathname, "/saved")}
                badge={savedIds.length}
              />
              <NavLink
                href="/notifications"
                label="Notifications"
                icon={Bell}
                active={isActive(pathname, "/notifications")}
              />
            </>
          ) : (
            <Link
              href="/#how-it-works"
              className="inline-flex h-10 items-center rounded-md px-3 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
            >
              How it works
            </Link>
          )}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button asChild size="default" className="ml-1">
            <Link href="/items/new">
              <Plus />
              <span className="hidden lg:inline">List an Item</span>
              <span className="lg:hidden">List</span>
            </Link>
          </Button>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Open account menu"
                  className="ml-1 flex cursor-pointer items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary focus-visible:ring-offset-2"
                >
                  <Avatar className="h-9 w-9">
                    <AvatarImage
                      src={user.profile.avatar_url || undefined}
                      alt={user.profile.full_name}
                    />
                    <AvatarFallback>{getInitials(user.profile.full_name)}</AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate text-sm font-semibold text-ink">
                    {user.profile.full_name}
                  </p>
                  <p className="truncate text-xs text-ink-muted">{user.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard">
                    <LayoutDashboard />
                    Dashboard
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/listings">
                    <Package />
                    My Listings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <UserRound />
                    Profile &amp; settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={(e) => { e.preventDefault(); toggleTheme(); }}>
                  {isDark ? <Sun /> : <Moon />}
                  {isDark ? "Light mode" : "Dark mode"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => logout()}
                  className="text-danger focus:bg-danger-soft [&_svg]:text-danger"
                >
                  <LogOut />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              >
                {isDark ? <Sun /> : <Moon />}
              </Button>
              <Button asChild variant="outline">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild variant="secondary" className="hidden lg:inline-flex">
                <Link href="/signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile controls */}
        <div className="ml-auto flex items-center gap-1 md:hidden">
          <Button asChild variant="ghost" size="icon" aria-label="Search listings">
            <Link href="/browse">
              <Search />
            </Link>
          </Button>
          {user && (
            <Button asChild variant="ghost" size="icon" aria-label="Notifications">
              <Link href="/notifications">
                <Bell />
              </Link>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleMobile}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
          >
            {mobileOpen ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-menu"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-surface md:hidden animate-fade-in"
        >
          <div className="container-page space-y-4 py-4">
            {user && (
              <div className="flex items-center gap-3 rounded-md bg-canvas p-3">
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
            <nav aria-label="Mobile" className="grid gap-0.5">
              {mobileLinks.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={closeMobile}
                  aria-current={isActive(pathname, href) ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive(pathname, href)
                      ? "bg-brand-soft text-brand"
                      : "text-ink hover:bg-surface-sunken"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </Link>
              ))}
              {!user && (
                <Link
                  href="/#how-it-works"
                  onClick={closeMobile}
                  className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface-sunken"
                >
                  <span className="h-4 w-4" aria-hidden="true" />
                  How it works
                </Link>
              )}
            </nav>

            <div className="flex items-center gap-2 border-t border-line pt-4">
              <Button type="button" variant="outline" onClick={toggleTheme} className="flex-1">
                {isDark ? <Sun /> : <Moon />}
                {isDark ? "Light mode" : "Dark mode"}
              </Button>
              {user ? (
                <Button
                  type="button"
                  variant="destructive-outline"
                  className="flex-1"
                  onClick={() => {
                    closeMobile();
                    void logout();
                  }}
                >
                  <LogOut />
                  Log out
                </Button>
              ) : null}
            </div>

            {!user && (
              <div className="grid grid-cols-2 gap-2">
                <Button asChild variant="outline">
                  <Link href="/login" onClick={closeMobile}>
                    Log in
                  </Link>
                </Button>
                <Button asChild>
                  <Link href="/signup" onClick={closeMobile}>
                    Sign up
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
