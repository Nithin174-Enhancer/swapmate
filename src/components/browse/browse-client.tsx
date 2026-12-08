"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PackageOpen, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { ItemCard } from "@/components/items/item-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORIES, CONDITIONS, SAMPLE_LOCATIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ItemWithOwner } from "@/types/database";

interface BrowseClientProps {
  initialItems: ItemWithOwner[];
  initialFilters: {
    q: string;
    category: string;
    condition: string;
    location: string;
    sort: string;
  };
}

export function BrowseClient({ initialItems, initialFilters }: BrowseClientProps) {
  const router = useRouter();
  const [items, setItems] = React.useState<ItemWithOwner[]>(initialItems);
  const [loading, setLoading] = React.useState(false);

  const [q, setQ] = React.useState(initialFilters.q);
  const [category, setCategory] = React.useState(initialFilters.category || "All");
  const [condition, setCondition] = React.useState(initialFilters.condition || "All");
  const [location, setLocation] = React.useState(initialFilters.location || "All");
  const [sort, setSort] = React.useState(initialFilters.sort || "newest");

  const fetchFiltered = React.useCallback(
    async (next: {
      q: string;
      category: string;
      condition: string;
      location: string;
      sort: string;
    }) => {
      setLoading(true);
      const params = new URLSearchParams();
      if (next.q.trim()) params.set("q", next.q.trim());
      if (next.category && next.category !== "All") params.set("category", next.category);
      if (next.condition && next.condition !== "All")
        params.set("condition", next.condition);
      if (next.location && next.location !== "All")
        params.set("location", next.location);
      if (next.sort && next.sort !== "newest") params.set("sort", next.sort);

      const qs = params.toString();
      router.replace(qs ? `/browse?${qs}` : "/browse", { scroll: false });

      try {
        const res = await fetch(`/api/items${qs ? `?${qs}` : ""}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setItems(data.items || []);
        }
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchFiltered({ q, category, condition, location, sort });
  };

  const resetFilters = () => {
    const reset = {
      q: "",
      category: "All",
      condition: "All",
      location: "All",
      sort: "newest",
    };
    setQ("");
    setCategory("All");
    setCondition("All");
    setLocation("All");
    setSort("newest");
    void fetchFiltered(reset);
  };

  const hasActiveFilters =
    Boolean(q.trim()) ||
    category !== "All" ||
    condition !== "All" ||
    location !== "All";

  const availableLocations = React.useMemo(() => {
    const set = new Set<string>([...SAMPLE_LOCATIONS]);
    initialItems.forEach((i) => {
      if (i.location) set.add(i.location);
    });
    return Array.from(set).sort();
  }, [initialItems]);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
            Browse community items
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Discover items to swap, borrow, or claim near you.
          </p>
        </div>
        <Button asChild className="w-fit gap-1.5">
          <Link href="/items/new">
            <Plus className="h-4 w-4" />
            List an item
          </Link>
        </Button>
      </div>

      {/* Search & Select Filters */}
      <div className="space-y-4 rounded-2xl border border-stone-200/80 bg-white p-5 shadow-2xs dark:border-stone-800 dark:bg-stone-900">
        <div className="grid gap-3 md:grid-cols-12">
          <form
            onSubmit={handleSearchSubmit}
            className="flex gap-2 md:col-span-5"
          >
            <div className="relative flex-1">
              <Search
                className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search items, brands, or looking-for..."
                aria-label="Search listings"
                className="pl-10"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          <div className="md:col-span-2">
            <Select
              value={condition}
              onValueChange={(val) => {
                setCondition(val);
                void fetchFiltered({ q, category, condition: val, location, sort });
              }}
            >
              <SelectTrigger aria-label="Filter by condition">
                <SelectValue placeholder="Condition" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All conditions</SelectItem>
                {CONDITIONS.map((cond) => (
                  <SelectItem key={cond} value={cond}>
                    {cond}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              value={location}
              onValueChange={(val) => {
                setLocation(val);
                void fetchFiltered({ q, category, condition, location: val, sort });
              }}
            >
              <SelectTrigger aria-label="Filter by location">
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All locations</SelectItem>
                {availableLocations.map((loc) => (
                  <SelectItem key={loc} value={loc}>
                    {loc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={sort}
              onValueChange={(val) => {
                setSort(val);
                void fetchFiltered({ q, category, condition, location, sort: val });
              }}
            >
              <SelectTrigger aria-label="Sort items">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="title">Title A–Z</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-stone-500">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Category:
          </span>
          {["All", ...CATEGORIES].map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  void fetchFiltered({ q, category: cat, condition, location, sort });
                }}
                className={cn(
                  "cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]",
                  active
                    ? "bg-[#0D9488] text-white dark:bg-teal-500 dark:text-stone-950"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
                )}
              >
                {cat}
              </button>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-sm text-stone-600 dark:text-stone-400">
        <span>
          {loading
            ? "Updating results..."
            : `Showing ${items.length} ${items.length === 1 ? "item" : "items"}`}
        </span>
      </div>

      {/* Grid / Skeletons / Empty State */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
            >
              <Skeleton className="aspect-[4/3] w-full rounded-xl" />
              <div className="mt-4 space-y-2.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <div className="flex items-center justify-between pt-3">
                  <Skeleton className="h-7 w-24 rounded-full" />
                  <Skeleton className="h-8 w-24 rounded-xl" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center dark:border-stone-800 dark:bg-stone-900">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400">
            <PackageOpen className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-stone-900 dark:text-stone-100">
            No items match your search
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-stone-600 dark:text-stone-400">
            Try clearing a few filters or check back soon — neighbors list new items
            every day.
          </p>
          <div className="mt-6 flex items-center gap-3">
            {hasActiveFilters && (
              <Button variant="outline" onClick={resetFilters}>
                Clear all filters
              </Button>
            )}
            <Button asChild>
              <Link href="/items/new">List an item</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
