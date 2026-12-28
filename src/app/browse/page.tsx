import type { Metadata } from "next";
import { BrowseClient } from "@/components/browse/browse-client";
import { getItems } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Explore marketplace",
  description:
    "Search and filter campus items available to swap, borrow, or claim on SwapMate.",
};

export const dynamic = "force-dynamic";

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    type?: string;
    condition?: string;
    location?: string;
    sort?: string;
  }>;
}) {
  const sp = await searchParams;
  const initialFilters = {
    q: sp.q || "",
    category: sp.category || "All",
    type: sp.type || "All",
    condition: sp.condition || "All",
    location: sp.location || "All",
    sort: sp.sort || "newest",
  };

  const items = await getItems(initialFilters);

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-canvas">
      <div className="container-page py-8 sm:py-10">
        <BrowseClient initialItems={items} initialFilters={initialFilters} />
      </div>
    </div>
  );
}
