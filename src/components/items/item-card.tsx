"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, MapPin } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ShareButton } from "@/components/items/share-button";
import { SwapRequestDialog } from "@/components/items/swap-request-dialog";
import { cn, getInitials } from "@/lib/utils";
import type { ItemWithOwner } from "@/types/database";

interface ItemCardProps {
  item: ItemWithOwner;
}

export function ItemCard({ item }: ItemCardProps) {
  const { user, savedIds, setSavedIds } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);

  const isSaved = savedIds.includes(item.id);
  const isOwner = user?.id === item.owner_id;
  const coverImage = item.images[0] || "/seed/espresso.svg";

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
      }
    } catch {
      toast.error("Could not update saved items.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
        <Link href={`/items/${item.id}`} className="block h-full w-full">
          <img
            src={coverImage}
            alt={item.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <Badge className="bg-white/95 text-stone-800 shadow-xs backdrop-blur-xs dark:bg-stone-900/90 dark:text-stone-100">
            {item.listing_type}
          </Badge>
          {item.status === "swapped" && (
            <Badge variant="secondary" className="bg-stone-900/85 text-white">
              Swapped
            </Badge>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleSave}
          disabled={saving}
          aria-label={isSaved ? `Remove ${item.title} from saved` : `Save ${item.title}`}
          className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 text-stone-600 shadow-xs backdrop-blur-xs transition-colors hover:text-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:bg-stone-900/90 dark:text-stone-300"
        >
          <Heart
            className={cn(
              "h-4 w-4 transition-colors",
              isSaved && "fill-rose-500 text-rose-500"
            )}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-[#0D9488] dark:text-teal-400">
            {item.category}
          </span>
          <Badge variant="outline" className="shrink-0 text-[11px]">
            {item.condition}
          </Badge>
        </div>

        <div className="space-y-1">
          <Link
            href={`/items/${item.id}`}
            className="line-clamp-1 text-base font-semibold text-stone-900 transition-colors hover:text-[#0D9488] dark:text-stone-100 dark:hover:text-teal-400"
          >
            {item.title}
          </Link>
          <p className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.location}</span>
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="h-7 w-7">
              <AvatarImage
                src={item.owner.avatar_url || undefined}
                alt={item.owner.full_name}
              />
              <AvatarFallback className="text-[10px]">
                {getInitials(item.owner.full_name)}
              </AvatarFallback>
            </Avatar>
            <span className="truncate text-xs font-medium text-stone-700 dark:text-stone-300">
              {item.owner.full_name}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ShareButton
              itemId={item.id}
              title={item.title}
              variant="ghost"
              size="icon"
              iconOnly
              className="h-8 w-8 rounded-lg"
            />
            {isOwner ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/items/${item.id}/edit`}>Edit</Link>
              </Button>
            ) : (
              <SwapRequestDialog
                item={item}
                triggerLabel={
                  item.listing_type === "Give away"
                    ? "Claim"
                    : item.listing_type === "Lend"
                    ? "Borrow"
                    : "Request swap"
                }
                triggerSize="sm"
              />
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
