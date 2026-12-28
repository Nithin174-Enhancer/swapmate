import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Repeat2,
  ShieldCheck,
  Tag,
} from "lucide-react";
import { ImageGallery } from "@/components/items/image-gallery";
import { OwnerActions } from "@/components/items/owner-actions";
import { SaveToggleButton } from "@/components/items/save-toggle-button";
import { ShareButton } from "@/components/items/share-button";
import { SwapRequestDialog } from "@/components/items/swap-request-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser, getItemById } from "@/lib/data/repository";
import {
  FALLBACK_ITEM_IMAGE,
  getItemStatusMeta,
  getListingTypeMeta,
} from "@/lib/listing";
import { cn, formatRelativeDate, getInitials } from "@/lib/utils";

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
    : `${baseUrl}${item.images[0] || FALLBACK_ITEM_IMAGE}`;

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
  const typeMeta = getListingTypeMeta(item.listing_type);
  const statusMeta = getItemStatusMeta(item.status);

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-canvas">
      <div className="container-page py-8 sm:py-10 animate-fade-in">
        {/* Top breadcrumb & owner bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-ink-muted">
            <Link
              href="/browse"
              className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-brand"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Explore
            </Link>
            <span className="text-ink-subtle">/</span>
            <Link
              href={`/browse?category=${encodeURIComponent(item.category)}`}
              className="hover:text-brand"
            >
              {item.category}
            </Link>
          </nav>

          {isOwner && <OwnerActions itemId={item.id} title={item.title} />}
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left column: gallery + description & specs */}
          <div className="space-y-6 lg:col-span-7">
            <ImageGallery images={item.images} title={item.title} />

            <Card>
              <CardContent className="space-y-6 p-6">
                <div>
                  <h2 className="text-base font-semibold text-ink">Description</h2>
                  <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                    {item.description}
                  </p>
                </div>

                {item.looking_for && (
                  <div className="rounded-md border border-brand/20 bg-brand-soft/60 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
                      <Repeat2 className="h-4 w-4" aria-hidden="true" />
                      Looking for in return
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-ink">
                      {item.looking_for}
                    </p>
                  </div>
                )}

                <div className="border-t border-line pt-5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Item details
                  </h2>
                  <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-4">
                    <div>
                      <dt className="text-xs text-ink-subtle">Type</dt>
                      <dd className="mt-0.5 font-medium text-ink">{typeMeta.label}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-subtle">Category</dt>
                      <dd className="mt-0.5 font-medium text-ink">{item.category}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-subtle">Condition</dt>
                      <dd className="mt-0.5 font-medium text-ink">{item.condition}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-subtle">Availability</dt>
                      <dd className={cn("mt-0.5 font-medium", statusMeta.text)}>
                        {statusMeta.label}
                      </dd>
                    </div>
                  </dl>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right column: sticky action panel */}
          <div className="space-y-5 lg:col-span-5">
            <div className="space-y-5 lg:sticky lg:top-24">
              <Card>
                <CardContent className="space-y-5 p-6">
                  <div className="flex flex-wrap items-center gap-2">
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

                  <div>
                    <h1 className="text-2xl font-bold leading-tight text-ink sm:text-[1.75rem]">
                      {item.title}
                    </h1>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-brand" aria-hidden="true" />
                        {item.location}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Tag className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                        {item.category}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                        Listed {formatRelativeDate(item.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-line pt-5">
                    {!isOwner ? (
                      <div className="space-y-2.5">
                        <SwapRequestDialog
                          item={item}
                          triggerSize="lg"
                          triggerClassName="w-full"
                        />
                        <div className="grid grid-cols-2 gap-2.5">
                          <SaveToggleButton itemId={item.id} size="lg" className="w-full" />
                          <ShareButton
                            itemId={item.id}
                            title={item.title}
                            size="lg"
                            className="w-full"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <p className="rounded-md bg-canvas px-3.5 py-2.5 text-xs text-ink-muted">
                          This is your listing. Share it with classmates or manage incoming
                          requests from{" "}
                          <Link href="/requests" className="font-semibold text-brand hover:underline">
                            Requests
                          </Link>
                          .
                        </p>
                        <ShareButton
                          itemId={item.id}
                          title={item.title}
                          size="lg"
                          className="w-full"
                        />
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Owner card */}
              <Card>
                <CardContent className="flex items-center gap-3.5 p-5">
                  <Avatar className="h-12 w-12">
                    <AvatarImage
                      src={item.owner.avatar_url || undefined}
                      alt={item.owner.full_name}
                    />
                    <AvatarFallback>{getInitials(item.owner.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink-subtle">Listed by</p>
                    <p className="truncate text-sm font-semibold text-ink">
                      {item.owner.full_name}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      {item.owner.location || item.location}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <div className="flex items-start gap-2.5 rounded-lg border border-line bg-surface p-4 text-xs leading-relaxed text-ink-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <p>
                  Meet in a well-lit public spot on campus and inspect the item before
                  marking the exchange complete.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
