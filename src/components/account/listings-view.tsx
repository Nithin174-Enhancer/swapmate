"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  Package,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ShareButton } from "@/components/items/share-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  FALLBACK_ITEM_IMAGE,
  getItemStatusMeta,
  getListingTypeMeta,
} from "@/lib/listing";
import { cn, formatRelativeDate } from "@/lib/utils";
import type { ItemWithOwner } from "@/types/database";

export function ListingsView({ initialListings }: { initialListings: ItemWithOwner[] }) {
  const router = useRouter();
  const [listings, setListings] = React.useState(initialListings);
  const [filter, setFilter] = React.useState<
    "all" | "available" | "pending" | "borrowed" | "swapped" | "given"
  >("all");

  const filtered = React.useMemo(() => {
    if (filter === "all") return listings;
    return listings.filter((i) => i.status === filter);
  }, [listings, filter]);

  const handleDelete = async (id: string, title: string) => {
    try {
      const res = await fetch(`/api/items/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to delete listing.");
        return false;
      }
      setListings((prev) => prev.filter((item) => item.id !== id));
      toast.success(`Removed "${title}"`);
      router.refresh();
    } catch {
      toast.error("Could not delete listing.");
      return false;
    }
  };

  const filters: { value: typeof filter; label: string; count: number }[] = [
    { value: "all", label: "All", count: listings.length },
    {
      value: "available",
      label: "Available",
      count: listings.filter((i) => i.status === "available").length,
    },
    {
      value: "pending",
      label: "Reserved",
      count: listings.filter((i) => i.status === "pending").length,
    },
    {
      value: "borrowed",
      label: "Borrowed",
      count: listings.filter((i) => i.status === "borrowed").length,
    },
    {
      value: "swapped",
      label: "Swapped",
      count: listings.filter((i) => i.status === "swapped").length,
    },
    {
      value: "given",
      label: "Given Away",
      count: listings.filter((i) => i.status === "given").length,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="My Listings"
        description="Edit details, share links, check availability, or remove items you've finished sharing."
        actions={
          <Button asChild>
            <Link href="/items/new">
              <Plus />
              List an item
            </Link>
          </Button>
        }
      />

      {listings.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line pb-3">
          {filters.map((f) => {
            const active = filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                aria-pressed={active}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand text-brand-contrast"
                    : "text-ink-muted hover:bg-surface hover:text-ink"
                )}
              >
                {f.label}{" "}
                <span className={cn("ml-1 tabular-nums text-xs", active ? "text-brand-contrast/80" : "text-ink-subtle")}>
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {listings.length === 0 ? (
        <EmptyState
          icon={Package}
          title="You haven't listed anything yet"
          description="Post an item you no longer need so classmates can swap, borrow, or claim it."
          action={
            <Button asChild>
              <Link href="/items/new">
                <Plus />
                List your first item
              </Link>
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          compact
          icon={Package}
          title="No listings in this status"
          description="Try switching back to All to see your other items."
          action={
            <Button variant="outline" onClick={() => setFilter("all")}>
              Show all listings
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card">
          {filtered.map((item) => {
            const typeMeta = getListingTypeMeta(item.listing_type);
            const statusMeta = getItemStatusMeta(item.status);
            return (
              <div
                key={item.id}
                className="flex flex-col gap-4 p-4 transition-colors hover:bg-surface-sunken/50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <Link
                    href={`/items/${item.id}`}
                    className="h-20 w-24 shrink-0 overflow-hidden rounded-md border border-line bg-surface-sunken"
                  >
                    <img
                      src={item.images[0] || FALLBACK_ITEM_IMAGE}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={typeMeta.badge}>{typeMeta.label}</Badge>
                      <Badge variant={statusMeta.badge}>
                        <span
                          className={cn("h-1.5 w-1.5 rounded-full", statusMeta.dot)}
                          aria-hidden="true"
                        />
                        {statusMeta.label}
                      </Badge>
                      <Badge variant="outline">{item.condition}</Badge>
                    </div>
                    <Link
                      href={`/items/${item.id}`}
                      className="block truncate text-sm font-semibold text-ink hover:text-brand sm:text-base"
                    >
                      {item.title}
                    </Link>
                    <p className="truncate text-xs text-ink-muted">
                      {item.category} · {item.location} · Listed{" "}
                      {formatRelativeDate(item.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  <ShareButton
                    itemId={item.id}
                    title={item.title}
                    size="sm"
                    variant="outline"
                  />
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/items/${item.id}`}>
                      <ExternalLink />
                      View
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/items/${item.id}/edit`}>
                      <Pencil />
                      Edit
                    </Link>
                  </Button>
                  <ConfirmDialog
                    trigger={
                      <Button size="sm" variant="destructive-outline">
                        <Trash2 />
                        Delete
                      </Button>
                    }
                    title="Delete listing?"
                    description={
                      <>
                        This permanently removes &ldquo;{item.title}&rdquo; and any
                        associated requests. This cannot be undone.
                      </>
                    }
                    confirmLabel="Delete listing"
                    destructive
                    onConfirm={() => handleDelete(item.id, item.title)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
