import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Compass, Heart } from "lucide-react";
import { ItemCard } from "@/components/items/item-card";
import { AccountShell } from "@/components/layout/account-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { getCurrentUser, getDashboardData } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Saved Items",
  description: "Your bookmarked items on SwapMate.",
};

export const dynamic = "force-dynamic";

export default async function SavedItemsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/saved");
  }

  const { savedItems } = await getDashboardData(user.id);

  return (
    <AccountShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Account"
          title="Saved Items"
          description={
            savedItems.length > 0
              ? `${savedItems.length} ${savedItems.length === 1 ? "item" : "items"} saved for later.`
              : "Bookmark listings you're interested in to keep track of them here."
          }
          actions={
            <Button asChild variant="outline">
              <Link href="/browse">
                <Compass />
                Explore more
              </Link>
            </Button>
          }
        />

        {savedItems.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="No saved items yet"
            description="Tap the heart icon on any listing to save it here and compare options later."
            action={
              <Button asChild>
                <Link href="/browse">Explore marketplace</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {savedItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </AccountShell>
  );
}
