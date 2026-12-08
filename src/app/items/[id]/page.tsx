import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, MapPin, Repeat2, Tag } from "lucide-react";
import { ImageGallery } from "@/components/items/image-gallery";
import { OwnerActions } from "@/components/items/owner-actions";
import { SaveToggleButton } from "@/components/items/save-toggle-button";
import { ShareButton } from "@/components/items/share-button";
import { SwapRequestDialog } from "@/components/items/swap-request-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser, getItemById } from "@/lib/data/repository";
import { formatRelativeDate, getInitials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const item = await getItemById(id);

  if (!item) {
    return { title: "Item not found" };
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const imageUrl = item.images[0]?.startsWith("http")
    ? item.images[0]
    : `${baseUrl}${item.images[0] || "/seed/espresso.svg"}`;

  const description = item.looking_for
    ? `${item.description.slice(0, 120)} — Looking for: ${item.looking_for}`
    : item.description.slice(0, 160);

  return {
    title: item.title,
    description,
    openGraph: {
      title: `${item.title} · ${item.listing_type} on SwapMate`,
      description,
      type: "article",
      url: `${baseUrl}/items/${item.id}`,
      images: [{ url: imageUrl, width: 800, height: 600, alt: item.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${item.title} on SwapMate`,
      description,
      images: [imageUrl],
    },
  };
}

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [item, currentUser] = await Promise.all([
    getItemById(id),
    getCurrentUser(),
  ]);

  if (!item) {
    notFound();
  }

  const isOwner = currentUser?.id === item.owner_id;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-in">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 transition-colors hover:text-[#0D9488] dark:text-stone-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to browse
        </Link>

        {isOwner && <OwnerActions itemId={item.id} title={item.title} />}
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left: Gallery */}
        <div className="lg:col-span-7">
          <ImageGallery images={item.images} title={item.title} />
        </div>

        {/* Right: Item Info & Owner Card */}
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{item.listing_type}</Badge>
              <Badge variant="outline">{item.condition}</Badge>
              <Badge variant="secondary" className="gap-1">
                <Tag className="h-3 w-3" />
                {item.category}
              </Badge>
              {item.status === "swapped" && (
                <Badge variant="secondary">Swapped</Badge>
              )}
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
              {item.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm text-stone-500 dark:text-stone-400">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#0D9488]" />
                {item.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                Listed {formatRelativeDate(item.created_at)}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200/80 bg-white p-6 dark:border-stone-800 dark:bg-stone-900">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500">
              About this item
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-stone-700 dark:text-stone-300">
              {item.description}
            </p>

            {item.looking_for && (
              <div className="mt-5 rounded-xl border border-teal-200/80 bg-teal-50/70 p-4 dark:border-teal-900/60 dark:bg-teal-950/30">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                  <Repeat2 className="h-4 w-4" />
                  Looking for in return
                </div>
                <p className="mt-1.5 text-sm text-teal-950 dark:text-teal-100">
                  {item.looking_for}
                </p>
              </div>
            )}
          </div>

          {/* Owner Card */}
          <Card>
            <CardContent className="space-y-5 p-6">
              <div className="flex items-center gap-3.5">
                <Avatar className="h-12 w-12">
                  <AvatarImage
                    src={item.owner.avatar_url || undefined}
                    alt={item.owner.full_name}
                  />
                  <AvatarFallback>{getInitials(item.owner.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-stone-500">Listed by</p>
                  <p className="truncate text-base font-semibold text-stone-900 dark:text-stone-100">
                    {item.owner.full_name}
                  </p>
                  <p className="truncate text-xs text-stone-500">
                    {item.owner.location || item.location}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!isOwner && (
                  <SwapRequestDialog
                    item={item}
                    triggerSize="lg"
                    triggerClassName="flex-1"
                  />
                )}
                <ShareButton
                  itemId={item.id}
                  title={item.title}
                  size="lg"
                  className={isOwner ? "flex-1" : ""}
                />
                {!isOwner && <SaveToggleButton itemId={item.id} />}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
