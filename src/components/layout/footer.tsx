import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand";

const COLUMNS = [
  {
    title: "Marketplace",
    links: [
      { href: "/browse", label: "Explore listings" },
      { href: "/browse?type=Swap", label: "Swap items" },
      { href: "/browse?type=Give%20away", label: "Free items" },
      { href: "/browse?type=Lend", label: "Borrow items" },
    ],
  },
  {
    title: "Your account",
    links: [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/listings", label: "My Listings" },
      { href: "/requests", label: "Requests" },
      { href: "/saved", label: "Saved Items" },
    ],
  },
  {
    title: "Get started",
    links: [
      { href: "/items/new", label: "List an item" },
      { href: "/#how-it-works", label: "How it works" },
      { href: "/signup", label: "Create an account" },
      { href: "/login", label: "Log in" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs space-y-3">
          <BrandLogo />
          <p className="text-sm leading-relaxed text-ink-muted">
            The campus marketplace for swapping, lending and giving away the things
            students actually need.
          </p>
        </div>

        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title} className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
              {col.title}
            </h2>
            <ul className="space-y-2">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-ink-muted transition-colors hover:text-brand"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-ink-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} SwapMate. Built for students, by students.</p>
          <p>Swap · Give Away · Lend</p>
        </div>
      </div>
    </footer>
  );
}
