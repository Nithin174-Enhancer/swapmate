import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ItemForm } from "@/components/items/item-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "List an item",
  description: "Share an item you no longer need to swap, lend, or give away on SwapMate.",
};

export const dynamic = "force-dynamic";

export default async function NewItemPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/items/new");
  }

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-canvas">
      <div className="container-page max-w-3xl space-y-6 py-8 sm:py-10 animate-fade-in">
        <Link
          href="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to marketplace
        </Link>

        <PageHeader
          eyebrow="New listing"
          title="List an item"
          description="Add up to 5 photos and tell students how you'd like to share it."
        />

        <Card>
          <CardContent className="p-6 sm:p-8">
            <ItemForm mode="create" defaultLocation={user.profile.location || ""} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
