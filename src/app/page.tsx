import Link from "next/link";
import {
  Armchair,
  ArrowRight,
  BookOpen,
  Camera,
  Dumbbell,
  Gift,
  Handshake,
  Laptop,
  Music,
  Repeat2,
  Shirt,
  Utensils,
  Wrench,
} from "lucide-react";
import { ItemCard } from "@/components/items/item-card";
import { HeroSearch } from "@/components/landing/hero-search";
import { Button } from "@/components/ui/button";
import { CATEGORIES } from "@/lib/constants";
import { getItems } from "@/lib/data/repository";

export const dynamic = "force-dynamic";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Electronics: Laptop,
  "Home & Kitchen": Utensils,
  "Books & Media": BookOpen,
  "Sports & Outdoors": Dumbbell,
  "Music & Instruments": Music,
  Furniture: Armchair,
  "Fashion & Accessories": Shirt,
  "Tools & DIY": Wrench,
};

const EXCHANGE_MODES = [
  {
    type: "Swap",
    title: "Swap",
    description: "Trade something you've finished using for something you need next.",
    icon: Repeat2,
    href: "/browse?type=Swap",
    tint: "bg-type-swap-soft text-type-swap",
  },
  {
    type: "Give away",
    title: "Give Away",
    description: "Pass along free gear, books, and essentials to fellow students.",
    icon: Gift,
    href: "/browse?type=Give%20away",
    tint: "bg-type-give-soft text-type-give",
  },
  {
    type: "Lend",
    title: "Lend",
    description: "Share tools, cameras, or equipment temporarily and get them back.",
    icon: Handshake,
    href: "/browse?type=Lend",
    tint: "bg-type-lend-soft text-type-lend",
  },
];

const STEPS = [
  {
    number: "01",
    title: "List what you have",
    description:
      "Add clear photos, pick a category and condition, and choose Swap, Give Away, or Lend.",
    icon: Camera,
  },
  {
    number: "02",
    title: "Connect with students",
    description:
      "Receive offers or send a quick request explaining what you'd like to swap or borrow.",
    icon: Repeat2,
  },
  {
    number: "03",
    title: "Meet up & complete",
    description:
      "Hand over the item on campus, confirm the exchange, and mark it complete in your dashboard.",
    icon: Handshake,
  },
];

export default async function HomePage() {
  const featuredItems = await getItems({ limit: 8 });

  return (
    <div className="animate-fade-in">
      {/* Compact marketplace hero */}
      <section className="border-b border-line bg-canvas">
        <div className="container-page py-12 sm:py-16 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.25fr_0.75fr]">
            <div className="space-y-6">
              <p className="eyebrow">Campus marketplace</p>
              <h1 className="max-w-2xl text-3xl font-bold leading-[1.12] text-ink sm:text-4xl lg:text-[2.85rem]">
                Swap, borrow and share essentials across campus.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-ink-muted">
                Find textbooks, electronics, room essentials, and sports gear listed by
                people in your community — no fees, no clutter.
              </p>

              <HeroSearch />

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link href="/browse">
                    Explore marketplace
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/items/new">List an item</Link>
                </Button>
              </div>
            </div>

            {/* Exchange mode quick picker */}
            <div className="grid gap-3">
              {EXCHANGE_MODES.map((mode) => {
                const Icon = mode.icon;
                return (
                  <Link
                    key={mode.type}
                    href={mode.href}
                    className="group flex items-start gap-4 rounded-lg border border-line bg-surface p-4 shadow-card transition-[border-color,box-shadow] hover:border-brand-secondary/50 hover:shadow-raised"
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${mode.tint}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-ink group-hover:text-brand">
                          {mode.title}
                        </h2>
                        <ArrowRight className="h-4 w-4 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                        {mode.description}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Category strip */}
      <section className="border-b border-line bg-surface">
        <div className="container-page py-8">
          <div className="flex items-center justify-between gap-4 pb-4">
            <h2 className="text-sm font-semibold text-ink">Browse by category</h2>
            <Link
              href="/browse"
              className="text-xs font-semibold text-brand hover:underline"
            >
              All categories
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
            {CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category] ?? Wrench;
              return (
                <Link
                  key={category}
                  href={`/browse?category=${encodeURIComponent(category)}`}
                  className="group flex flex-col items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-3.5 text-center transition-colors hover:border-brand-secondary/50 hover:bg-brand-soft/50"
                >
                  <Icon
                    className="h-5 w-5 text-ink-muted transition-colors group-hover:text-brand"
                    aria-hidden="true"
                  />
                  <span className="line-clamp-1 text-xs font-medium text-ink">
                    {category.split(" & ")[0]}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent listings grid */}
      <section className="bg-surface">
        <div className="container-page py-14 sm:py-16">
          <div className="flex flex-col gap-3 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Freshly listed</p>
              <h2 className="mt-1 text-2xl font-bold text-ink">
                Latest items from your community
              </h2>
            </div>
            <Button asChild variant="outline" size="sm" className="w-fit">
              <Link href="/browse">
                View all listings
                <ArrowRight />
              </Link>
            </Button>
          </div>

          {featuredItems.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line-strong p-12 text-center">
              <p className="text-sm font-medium text-ink">No listings yet</p>
              <p className="mt-1 text-sm text-ink-muted">
                Be the first to share something useful with your campus.
              </p>
              <Button asChild className="mt-5">
                <Link href="/items/new">List an item</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featuredItems.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-t border-line bg-canvas">
        <div className="container-page py-14 sm:py-16">
          <div className="max-w-xl">
            <p className="eyebrow">How it works</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">
              Simple, transparent campus exchanges
            </h2>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="rounded-lg border border-line bg-surface p-6 shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-soft text-brand">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-ink-subtle">
                      {step.number}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-ink">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
