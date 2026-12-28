"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PackageOpen, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { ItemCard, ItemCardSkeleton } from "@/components/items/item-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORIES, CONDITIONS, LISTING_TYPES, SAMPLE_LOCATIONS } from "@/lib/constants";
import { getListingTypeMeta } from "@/lib/listing";
import { cn } from "@/lib/utils";
import type { ItemWithOwner } from "@/types/database";

interface BrowseFilters {
  q: string;
  category: string;
  type: string;
  condition: string;
  location: string;
  sort: string;
}

interface BrowseClientProps {
  initialItems: ItemWithOwner[];
  initialFilters: BrowseFilters;
}

export function BrowseClient({ initialItems, initialFilters }: BrowseClientProps) {
  const router = useRouter();
  const [rawItems, setRawItems] = React.useState<ItemWithOwner[]>(initialItems);
  const [loading, setLoading] = React.useState(false);

  const [q, setQ] = React.useState(initialFilters.q);
  const [category, setCategory] = React.useState(initialFilters.category || "All");
  const [type, setType] = React.useState(initialFilters.type || "All");
  const [condition, setCondition] = React.useState(initialFilters.condition || "All");
  const [location, setLocation] = React.useState(initialFilters.location || "All");
  const [sort, setSort] = React.useState(initialFilters.sort || "newest");
  const [availableOnly, setAvailableOnly] = React.useState(false);

  const syncUrl = React.useCallback(
    (next: BrowseFilters) => {
      const params = new URLSearchParams();
      if (next.q.trim()) params.set("q", next.q.trim());
      if (next.category && next.category !== "All") params.set("category", next.category);
      if (next.type && next.type !== "All") params.set("type", next.type);
      if (next.condition && next.condition !== "All") params.set("condition", next.condition);
      if (next.location && next.location !== "All") params.set("location", next.location);
      if (next.sort && next.sort !== "newest") params.set("sort", next.sort);
      const qs = params.toString();
      router.replace(qs ? `/browse?${qs}` : "/browse", { scroll: false });
      return qs;
    },
    [router]
  );

  const fetchFiltered = React.useCallback(
    async (next: BrowseFilters) => {
      setLoading(true);
      syncUrl(next);

      const apiParams = new URLSearchParams();
      if (next.q.trim()) apiParams.set("q", next.q.trim());
      if (next.category && next.category !== "All") apiParams.set("category", next.category);
      if (next.condition && next.condition !== "All") apiParams.set("condition", next.condition);
      if (next.location && next.location !== "All") apiParams.set("location", next.location);
      if (next.sort && next.sort !== "newest") apiParams.set("sort", next.sort);
      const apiQs = apiParams.toString();

      try {
        const res = await fetch(`/api/items${apiQs ? `?${apiQs}` : ""}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setRawItems(data.items || []);
        }
      } finally {
        setLoading(false);
      }
    },
    [syncUrl]
  );

  // Client-side refinement for listing type & availability so we don't change the API route.
  const items = React.useMemo(() => {
    return rawItems.filter((item) => {
      if (type !== "All" && item.listing_type !== type) return false;
      if (availableOnly && item.status !== "available") return false;
      return true;
    });
  }, [rawItems, type, availableOnly]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchFiltered({ q, category, type, condition, location, sort });
  };

  const handleTypeChange = (nextType: string) => {
    setType(nextType);
    syncUrl({ q, category, type: nextType, condition, location, sort });
  };

  const resetFilters = () => {
    const reset: BrowseFilters = {
      q: "",
      category: "All",
      type: "All",
      condition: "All",
      location: "All",
      sort: "newest",
    };
    setQ("");
    setCategory("All");
    setType("All");
    setCondition("All");
    setLocation("All");
    setSort("newest");
    setAvailableOnly(false);
    void fetchFiltered(reset);
  };

  const hasActiveFilters =
    Boolean(q.trim()) ||
    category !== "All" ||
    type !== "All" ||
    condition !== "All" ||
    location !== "All" ||
    availableOnly;

  const availableLocations = React.useMemo(() => {
    const set = new Set<string>([...SAMPLE_LOCATIONS]);
    initialItems.forEach((i) => {
      if (i.location) set.add(i.location);
    });
    return Array.from(set).sort();
  }, [initialItems]);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        eyebrow="Explore"
        title="Campus marketplace"
        description="Search and filter items available to swap, claim for free, or borrow."
        actions={
          <Button asChild>
            <Link href="/items/new">
              <Plus />
              List an item
            </Link>
          </Button>
        }
      />

      {/* Category strip */}
      <nav
        aria-label="Categories"
        className="-mx-4 flex items-center gap-1.5 overflow-x-auto border-b border-line px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:px-0"
      >
        {["All", ...CATEGORIES].map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                void fetchFiltered({ q, category: cat, type, condition, location, sort });
              }}
              aria-pressed={active}
              className={cn(
                "shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary",
                active
                  ? "bg-brand text-brand-contrast"
                  : "text-ink-muted hover:bg-surface-sunken hover:text-ink"
              )}
            >
              {cat === "All" ? "All categories" : cat}
            </button>
          );
        })}
      </nav>

      {/* Search & filter bar */}
      <div className="space-y-3 rounded-lg border border-line bg-surface p-4 shadow-card">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search items, brands, or looking-for…"
                aria-label="Search listings"
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          <Select
            value={condition}
            onValueChange={(val) => {
              setCondition(val);
              void fetchFiltered({ q, category, type, condition: val, location, sort });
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

          <Select
            value={location}
            onValueChange={(val) => {
              setLocation(val);
              void fetchFiltered({ q, category, type, condition, location: val, sort });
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

          <Select
            value={sort}
            onValueChange={(val) => {
              setSort(val);
              void fetchFiltered({ q, category, type, condition, location, sort: val });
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

        {/* Listing type segmented filter + availability */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Type:
            </span>
            {["All", ...LISTING_TYPES].map((option) => {
              const active = type === option;
              const label = option === "All" ? "All types" : getListingTypeMeta(option).label;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleTypeChange(option)}
                  aria-pressed={active}
                  className={cn(
                    "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary",
                    active
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-muted">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-3.5 w-3.5 rounded-[3px] border-line-strong accent-[var(--brand)]"
              />
              Available only
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-danger hover:underline"
              >
                <X className="h-3.5 w-3.5" />
                Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-sm text-ink-muted">
        <p>
          {loading ? (
            "Updating results…"
          ) : (
            <>
              <span className="font-semibold tabular-nums text-ink">{items.length}</span>{" "}
              {items.length === 1 ? "listing" : "listings"} found
            </>
          )}
        </p>
      </div>

      {/* Grid / Skeletons / Empty State */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <ItemCardSkeleton key={idx} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={PackageOpen}
          title="No listings match your filters"
          description="Try broadening your search, switching listing type, or clearing a filter to see more items."
          action={
            <>
              {hasActiveFilters && (
                <Button variant="outline" onClick={resetFilters}>
                  Clear all filters
                </Button>
              )}
              <Button asChild>
                <Link href="/items/new">List an item</Link>
              </Button>
            </>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
