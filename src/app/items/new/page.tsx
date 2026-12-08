import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ItemForm } from "@/components/items/item-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "List an item",
  description: "Share an item you no longer need to swap, lend, or give away.",
};

export const dynamic = "force-dynamic";

export default async function NewItemPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/items/new");
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 animate-fade-in">
      <Card>
        <CardHeader className="space-y-2 border-b border-stone-100 pb-6 dark:border-stone-800">
          <CardTitle className="text-2xl font-bold tracking-tight">
            List an item
          </CardTitle>
          <CardDescription>
            Add up to 5 photos and tell your community how you&apos;d like to share it.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <ItemForm mode="create" defaultLocation={user.profile.location || ""} />
        </CardContent>
      </Card>
    </div>
  );
}
