import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ItemForm } from "@/components/items/item-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser, getItemById } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Edit listing",
};

export const dynamic = "force-dynamic";

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?redirectTo=${encodeURIComponent(`/items/${id}/edit`)}`);
  }

  const item = await getItemById(id);
  if (!item) {
    notFound();
  }
  if (item.owner_id !== user.id) {
    redirect(`/items/${id}`);
  }

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-canvas">
      <div className="container-page max-w-3xl space-y-6 py-8 sm:py-10 animate-fade-in">
        <Link
          href={`/items/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to listing
        </Link>

        <PageHeader
          eyebrow="Edit listing"
          title={item.title}
          description="Update photos, details, or how you want to share this item."
        />

        <Card>
          <CardContent className="p-6 sm:p-8">
            <ItemForm mode="edit" initialItem={item} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
