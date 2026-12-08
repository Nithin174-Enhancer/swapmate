"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Repeat2,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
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

export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [openPath, setOpenPath] = React.useState<string | null>(null);
  const mobileOpen = openPath === pathname;

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const toggleMobile = () =>
    setOpenPath((prev) => (prev === pathname ? null : pathname));
  const closeMobile = () => setOpenPath(null);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-stone-200/80 bg-[#FAFAF9]/90 backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded-lg dark:text-stone-50"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0D9488] text-white shadow-xs">
              <Repeat2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>SwapMate</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
            <Link
              href="/browse"
              className={cn(
                "text-sm font-medium transition-colors hover:text-[#0D9488] dark:hover:text-teal-400",
                pathname === "/browse"
                  ? "text-[#0D9488] dark:text-teal-400"
                  : "text-stone-600 dark:text-stone-300"
              )}
            >
              Browse
            </Link>
            <Link
              href="/#how-it-works"
              className="text-sm font-medium text-stone-600 transition-colors hover:text-[#0D9488] dark:text-stone-300 dark:hover:text-teal-400"
            >
              How it works
            </Link>
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-xl text-stone-600 dark:text-stone-300"
          >
            {mounted && theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>

          {user ? (
            <>
              <Button asChild size="sm" variant="outline" className="gap-1.5">
                <Link href="/items/new">
                  <Plus className="h-4 w-4" />
                  List an item
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Open account menu"
                    className="flex items-center gap-2 rounded-full p-0.5 pr-2 transition-colors hover:bg-stone-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:hover:bg-stone-800 cursor-pointer"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={user.profile.avatar_url || undefined}
                        alt={user.profile.full_name}
                      />
                      <AvatarFallback>{getInitials(user.profile.full_name)}</AvatarFallback>
                    </Avatar>
                    <span className="max-w-28 truncate text-sm font-medium text-stone-800 dark:text-stone-200">
                      {user.profile.full_name || "Account"}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-0.5">
                      <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                        {user.profile.full_name}
                      </p>
                      <p className="truncate text-xs text-stone-500">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard" className="flex items-center gap-2">
                      <LayoutDashboard className="h-4 w-4" />
                      Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/items/new" className="flex items-center gap-2">
                      <Plus className="h-4 w-4" />
                      List an item
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => logout()}
                    className="text-rose-600 focus:text-rose-600 dark:text-rose-400"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {mounted && theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleMobile}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-stone-200 bg-white px-4 py-4 md:hidden dark:border-stone-800 dark:bg-stone-950">
          <nav className="flex flex-col gap-3">
            <Link
              href="/browse"
              onClick={closeMobile}
              className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Browse
            </Link>
            <Link
              href="/#how-it-works"
              onClick={closeMobile}
              className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              How it works
            </Link>
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={closeMobile}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  Dashboard
                </Link>
                <Link
                  href="/items/new"
                  onClick={closeMobile}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#0D9488] hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/50"
                >
                  + List an item
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    closeMobile();
                    void logout();
                  }}
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                >
                  Log out
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 pt-2">
                <Button asChild variant="outline" className="flex-1">
                  <Link href="/login" onClick={closeMobile}>
                    Log in
                  </Link>
                </Button>
                <Button asChild className="flex-1">
                  <Link href="/signup" onClick={closeMobile}>
                    Sign up
                  </Link>
                </Button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
