import type { Metadata } from "next";
import { BrowseClient } from "@/components/browse/browse-client";
import { getItems } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Browse items",
  description:
    "Search and filter community items available to swap, borrow, or claim on SwapMate.",
};

export const dynamic = "force-dynamic";

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    condition?: string;
    location?: string;
    sort?: string;
  }>;
}) {
  const sp = await searchParams;
  const initialFilters = {
    q: sp.q || "",
    category: sp.category || "All",
    condition: sp.condition || "All",
    location: sp.location || "All",
    sort: sp.sort || "newest",
  };

  const items = await getItems(initialFilters);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <BrowseClient initialItems={items} initialFilters={initialFilters} />
    </div>
  );
}
