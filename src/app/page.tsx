import Link from "next/link";
import { ArrowRight, Camera, Handshake, Repeat2, Sparkles } from "lucide-react";
import { ItemCard } from "@/components/items/item-card";
import { HeroSearch } from "@/components/landing/hero-search";
import { Button } from "@/components/ui/button";
import { getItems } from "@/lib/data/repository";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    step: "01",
    title: "List",
    description:
      "Snap a few photos of something collecting dust, add its condition, and note what you'd enjoy in return.",
    icon: Camera,
  },
  {
    step: "02",
    title: "Match",
    description:
      "Browse local listings or receive swap offers from neighbors. Accept the trade that fits both of you.",
    icon: Repeat2,
  },
  {
    step: "03",
    title: "Swap",
    description:
      "Meet up locally, exchange items, and mark the swap complete. Zero clutter, zero waste.",
    icon: Handshake,
  },
];

export default async function HomePage() {
  const featuredItems = await getItems({ limit: 6 });

  return (
    <div className="animate-fade-in">
      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/80 px-3.5 py-1 text-xs font-medium text-teal-800 dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Community-first item exchange
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl lg:text-6xl dark:text-stone-50">
            Swap what you have.{" "}
            <span className="text-[#0D9488] dark:text-teal-400">
              Get what you need.
            </span>
          </h1>

          <p className="mx-auto max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg dark:text-stone-400">
            Give quality gear, books, and home goods a second chapter with neighbors
            nearby — swap, lend, or pass them on without spending a dime.
          </p>

          <HeroSearch />

          <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/browse" className="gap-2">
                Browse items
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href="/items/new">List an item</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section
        id="how-it-works"
        className="border-y border-stone-200/80 bg-white py-20 dark:border-stone-800 dark:bg-stone-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#0D9488] dark:text-teal-400">
              How it works
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              Three simple steps to your next swap
            </h2>
            <p className="text-sm text-stone-600 sm:text-base dark:text-stone-400">
              Built to keep exchanges friendly, transparent, and local.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-stone-200/80 bg-[#FAFAF9] p-8 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-400">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-semibold tracking-widest text-stone-400">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold text-stone-900 dark:text-stone-100">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Items Section */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#0D9488] dark:text-teal-400">
              Fresh from the community
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              Featured items ready to swap
            </h2>
          </div>
          <Button asChild variant="outline" className="w-fit gap-1.5">
            <Link href="/browse">
              View all items
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredItems.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
