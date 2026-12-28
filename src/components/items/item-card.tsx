"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, MapPin } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { FALLBACK_ITEM_IMAGE, getItemStatusMeta, getListingTypeMeta } from "@/lib/listing";
import { cn, formatRelativeDate, getInitials } from "@/lib/utils";
import type { ItemWithOwner } from "@/types/database";

interface ItemCardProps {
  item: ItemWithOwner;
}

export function ItemCard({ item }: ItemCardProps) {
  const { user, savedIds, setSavedIds } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);

  const isSaved = savedIds.includes(item.id);
  const coverImage = item.images[0] || FALLBACK_ITEM_IMAGE;
  const typeMeta = getListingTypeMeta(item.listing_type);
  const statusMeta = getItemStatusMeta(item.status);
  const isAvailable = item.status === "available";

  const handleToggleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      router.push(`/login?redirectTo=${encodeURIComponent(`/items/${item.id}`)}`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/items/${item.id}/save`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setSavedIds((prev) =>
          data.saved
            ? Array.from(new Set([...prev, item.id]))
            : prev.filter((id) => id !== item.id)
        );
        toast.success(data.saved ? "Saved to your list" : "Removed from saved");
      } else {
        toast.error("Could not update saved items.");
      }
    } catch {
      toast.error("Could not update saved items.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised">
      {/* Image area */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-sunken">
        <Link
          href={`/items/${item.id}`}
          className="block h-full w-full focus-visible:outline-none"
          tabIndex={-1}
          aria-hidden="true"
        >
          <img
            src={coverImage}
            alt={item.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Listing type badge */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5">
          <Badge variant={typeMeta.badge} className="shadow-card">
            {typeMeta.label}
          </Badge>
          {!isAvailable && (
            <Badge
              variant={statusMeta.badge}
              className="border border-line/60 bg-surface/95 shadow-card"
            >
              {statusMeta.label}
            </Badge>
          )}
        </div>

        {/* Favourite toggle */}
        <button
          type="button"
          onClick={handleToggleSave}
          disabled={saving}
          aria-label={isSaved ? `Remove ${item.title} from saved` : `Save ${item.title}`}
          aria-pressed={isSaved}
          className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line/80 bg-surface/95 text-ink-muted shadow-card transition-colors hover:border-danger/30 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary disabled:opacity-60"
        >
          <Heart
            className={cn(
              "h-4 w-4 transition-colors",
              isSaved && "fill-danger text-danger"
            )}
          />
        </button>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate font-medium text-brand">{item.category}</span>
          <span className="shrink-0 text-ink-muted">{item.condition}</span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 min-h-[2.625rem] text-[0.9375rem] font-semibold leading-snug text-ink transition-colors group-hover:text-brand">
          <Link
            href={`/items/${item.id}`}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {item.title}
          </Link>
        </h3>

        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
            <span className="truncate">{item.location}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 font-medium">
            <span
              className={cn("h-1.5 w-1.5 rounded-full", statusMeta.dot)}
              aria-hidden="true"
            />
            <span className={statusMeta.text}>{statusMeta.label}</span>
          </span>
        </div>

        {/* Footer — owner */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-muted" style={{ marginTop: "0.875rem" }}>
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="h-6 w-6">
              <AvatarImage
                src={item.owner.avatar_url || undefined}
                alt={item.owner.full_name}
              />
              <AvatarFallback className="text-[10px]">
                {getInitials(item.owner.full_name)}
              </AvatarFallback>
            </Avatar>
            <span className="truncate font-medium text-ink">
              {item.owner.full_name}
            </span>
          </div>
          <span className="shrink-0 text-ink-subtle">
            {formatRelativeDate(item.created_at)}
          </span>
        </div>
      </div>
    </article>
  );
}

export function ItemCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      <Skeleton className="aspect-[4/3] w-full rounded-none ring-0" />
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3.5 w-12" />
        </div>
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
        <div className="mt-2 flex items-center justify-between border-t border-line pt-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-3.5 w-20" />
          </div>
          <Skeleton className="h-3.5 w-10" />
        </div>
      </div>
    </div>
  );
}
